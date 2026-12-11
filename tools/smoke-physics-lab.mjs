import {chromium} from 'playwright';
import assert from 'node:assert/strict';
const browser=await chromium.launch({headless:true,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 const page=await browser.newPage({viewport:{width:1000,height:800}});
 page.on('pageerror',e=>console.error('page error',e));
 await page.goto('http://127.0.0.1:8765/experiments/physics-lab.html');
 await page.waitForFunction(()=>document.body.dataset.ready==='true',{},{timeout:30000});
 await page.waitForFunction(()=>document.body.dataset.rapier==='ready',{},{timeout:30000});
 await page.click('#run');
 await page.waitForFunction(()=>Number(document.body.dataset.rows)>=2,{},{timeout:30000});
 await page.click('#run');await page.selectOption('#mode','static');await page.click('#camera');
 await page.selectOption('#experiment','probe');await page.click('#run');
 await page.waitForFunction(()=>Number(document.body.dataset.probe)<1.45,{},{timeout:30000});
 await page.waitForTimeout(1600);
 const contact=Number(await page.locator('body').getAttribute('data-probe'));
 assert.ok(contact>1.15&&contact<1.5,'Rapier blade must stop at cylinder: '+contact);
 await page.selectOption('#contact','none');await page.click('#run');
 await page.waitForFunction(()=>Number(document.body.dataset.probe)<.9,{},{timeout:15000});
 await page.setViewportSize({width:390,height:844});await page.selectOption('#experiment','cut');await page.click('#run');
 await page.waitForFunction(()=>Number(document.body.dataset.rows)>=1,{},{timeout:15000});
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'mobile layout overflow');
 console.log('Chromium WebGL smoke: R0 ribbon, Rapier collision, no collision comparison, mobile viewport passed');
}finally{await browser.close()}
