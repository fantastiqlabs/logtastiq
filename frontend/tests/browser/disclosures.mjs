import assert from 'node:assert/strict'

// Call with a Playwright page on a loaded report and a visible summary locator.
export async function checkDisclosure(page, summary) {
  const expanded = () => summary.evaluate(node => node.parentElement.open)
  await summary.waitFor()
  assert.ok((await summary.innerText()).trim(), 'The control needs a visible label')
  const initial = await expanded()
  await summary.focus()
  await page.keyboard.press('Shift+Tab')
  await page.keyboard.press('Tab')
  assert.ok(await summary.evaluate(node => {
    const style = getComputedStyle(node)
    return node.matches(':focus-visible') && parseFloat(style.outlineWidth) >= 2 &&
      style.outlineStyle !== 'none' && style.boxShadow !== 'none'
  }), 'Tab should reach the summary with both focus bands visible')
  await page.keyboard.press('Enter')
  assert.equal(await expanded(), !initial)
  await page.keyboard.press('Space')
  assert.equal(await expanded(), initial)
}
