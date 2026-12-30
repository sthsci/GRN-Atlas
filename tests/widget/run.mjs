/** A disposable, authenticated localhost JupyterLab server for the live UI gate. */
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import net from 'node:net'
import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..')
const python=process.env.GRNATLAS_PYTHON || path.join(root,'.venv/bin/python')
const directory=fs.mkdtempSync(path.join(os.tmpdir(),'grnatlas-jupyter-'))
for(const name of ['runtime','config','ipython','notebooks','settings/@jupyterlab/notebook-extension','share/jupyter/kernels/grnatlas']) fs.mkdirSync(path.join(directory,name),{recursive:true})
fs.writeFileSync(path.join(directory,'settings/@jupyterlab/notebook-extension/tracker.jupyterlab-settings'),JSON.stringify({windowingMode:'none'}))
fs.writeFileSync(path.join(directory,'share/jupyter/kernels/grnatlas/kernel.json'),JSON.stringify({argv:[python,'-m','ipykernel_launcher','-f','{connection_file}'],display_name:'GRN Atlas',language:'python'}))
const probe=net.createServer()
await new Promise(resolve=>probe.listen(0,'127.0.0.1',resolve))
const port=probe.address().port
await new Promise(resolve=>probe.close(resolve))
const env={...process.env,JUPYTER_RUNTIME_DIR:path.join(directory,'runtime'),JUPYTER_CONFIG_DIR:path.join(directory,'config'),JUPYTERLAB_SETTINGS_DIR:path.join(directory,'settings'),IPYTHONDIR:path.join(directory,'ipython'),JUPYTER_PATH:path.join(directory,'share/jupyter'),GRNATLAS_JUPYTER_DIR:directory,GRNATLAS_PYTHON:python}
const log=fs.openSync(path.join(directory,'server.log'),'w')
const server=spawn(python,['-m','jupyterlab','--no-browser','--ip=127.0.0.1',`--port=${port}`,'--ServerApp.port_retries=0','--LabApp.expose_app_in_browser=True',`--ServerApp.root_dir=${directory}/notebooks`],{cwd:root,env,stdio:['ignore',log,log]})
try {
  const start=Date.now()
  while(!fs.readdirSync(env.JUPYTER_RUNTIME_DIR).some(n=>/^jpserver-.*\.json$/.test(n))) {
    if(server.exitCode!==null || Date.now()-start>60000) throw Error('Temporary Jupyter server failed; inspect '+directory+'/server.log')
    await new Promise(resolve=>setTimeout(resolve,250))
  }
  const child=spawn(process.execPath,[path.join(root,'tests/widget/journey.mjs')],{cwd:root,env,stdio:'inherit'})
  const code=await new Promise(resolve=>child.on('exit',resolve))
  if(code!==0) process.exitCode=1
  console.log('Notebook validation artifacts:',directory)
} finally { server.kill('SIGTERM'); fs.closeSync(log) }
