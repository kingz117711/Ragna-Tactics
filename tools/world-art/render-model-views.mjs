// Run against npm start after packing the source glTF models and their diffuse/opacity textures.
import { chromium } from '@playwright/test';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
const base=process.argv[2] || 'http://localhost:5173';
const input=JSON.parse(await readFile('public/assets/field-models/catalog.json'));
const root='public/assets/world-objects';await mkdir(root,{recursive:true});
const browser=await chromium.launch(),index={};
try {
  const page=await browser.newPage();
  await page.route('**/model-studio',route=>route.fulfill({contentType:'text/html',body:'<title>Model studio</title>'}));
  await page.route('**/model-studio.js',route=>route.fulfill({path:'tools/world-art/model-studio.js',contentType:'text/javascript'}));
  await page.goto(base+'/model-studio');
  for(const id of Object.keys(input)){
    for(let turn=0;turn<8;turn++) {
      const {data,...rect}=await page.evaluate(async ({id,turn})=>{
        const {prepareModelViews}=await import('/model-studio.js');
        const views=await prepareModelViews([{model:id,turn}],'field');
        const {img,...rect}=views.values().next().value;
        return {...rect,data:img.toDataURL('image/webp',.90).split(',')[1]};
      },{id,turn});
      await writeFile(root+'/'+id+'-'+turn+'.webp',Buffer.from(data,'base64'));
      index[id+'-'+turn]=rect;
    }
    console.log(id);
  }
  await writeFile(root+'/catalog.json',JSON.stringify(index)+'\n');
} finally {await browser.close();}
