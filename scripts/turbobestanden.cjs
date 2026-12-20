'use strict'
// Pages kan geen directory uitlezen. Publiceer alleen de bestandsnamen naast de producten.
const fs=require('node:fs')
const path=require('node:path')
const folder=process.argv[2]||'data'
const files=fs.readdirSync(folder).filter(f=>/^turbos-[a-zA-Z0-9._-]+\.json$/.test(f)&&f!=='turbos-index.json').sort()
fs.writeFileSync(path.join(folder,'turbos-index.json'),JSON.stringify(files)+'\n')
