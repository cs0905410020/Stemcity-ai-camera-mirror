import {test,expect} from '@playwright/test';
test('standby, portrait navigation and offline text assistant',async({page})=>{
  const errors:string[]=[];page.on('pageerror',error=>errors.push(error.message));
  await page.setViewportSize({width:1080,height:1920});await page.goto('/');
  await expect(page.getByRole('button',{name:'Start my mirror'})).toBeVisible();
  await page.screenshot({path:'../reports/testing/raw/portrait-standby.png',fullPage:true});
  for(const name of ['Try On','Grooming','Eyewear','Compare','Mirror'])await page.getByRole('navigation',{name:'Mirror tools'}).getByRole('button',{name,exact:true}).click();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  await page.getByRole('navigation',{name:'Mirror tools'}).getByRole('button',{name:'AI Assistant',exact:true}).click();
  await expect(page.getByText('STEMCity AI Mirror',{exact:true}).first()).toBeVisible();
  const panel=page.getByRole('region',{name:'STEMCity AI Mirror assistant'});
  const input=panel.getByRole('textbox',{name:'Message STEMCity AI Mirror'});
  for(const command of ['Show me a black blazer','Shirt ka colour blue karo','Chashma hatao']){
    await input.fill(command);await panel.getByRole('button',{name:'Send',exact:true}).click();
    await expect(panel.getByRole('log')).toContainText(command);
    await expect.poll(()=>panel.locator('.assistant-messages .assistant').count()).toBeGreaterThan(0);
  }
  await panel.getByRole('button',{name:'Close assistant',exact:true}).click();
  await page.setViewportSize({width:1920,height:1080});
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  await page.screenshot({path:'../reports/testing/raw/landscape-standby.png',fullPage:true});
  expect(errors).toEqual([]);
});
test('camera denial keeps controls usable',async({page,context})=>{
  await context.clearPermissions();await page.goto('/');await page.getByRole('button',{name:'Start my mirror'}).click();
  await expect(page.getByRole('button',{name:'Start camera',exact:true})).toBeEnabled();
  await expect(page.getByRole('button',{name:'Start my mirror'})).toBeVisible();
});
