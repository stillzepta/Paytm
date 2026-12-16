export function assess(input) {
  if (!input || typeof input !== 'object') throw new Error('Enter your shop details.');
  const name = typeof input.name === 'string' ? input.name.trim() : '';
  if (!name || name.length > 100) throw new Error('Shop name must contain 1–100 characters.');
  if (!['kirana', 'salon', 'retail'].includes(input.type)) throw new Error('Choose a valid shop type.');
  if (!['yes', 'no', 'unknown'].includes(input.existingCover)) throw new Error('Confirm existing cover status.');
  const amounts = {};
  for (const field of ['stock', 'equipment']) {
    const raw = input[field];
    if (raw === '' || raw === null || raw === undefined) { amounts[field] = null; continue; }
    if (!['string', 'number'].includes(typeof raw) || (typeof raw === 'string' && !raw.trim())) throw new Error('Enter a valid asset value.');
    if (typeof raw === 'string' && !/^\d+(\.\d+)?$/.test(raw.trim())) throw new Error('Enter a valid asset value.');
    const value = Number(raw);
    if (!Number.isFinite(value) || value < 0 || value > 1000000000) throw new Error('Asset values must be between ₹0 and ₹1 billion.');
    amounts[field] = value;
  }
  const questions = [];
  if (amounts.stock === null) questions.push('What is the approximate replacement value of your stock?');
  if (amounts.equipment === null) questions.push('What would it cost to replace your business equipment?');
  if (input.existingCover !== 'no') questions.push('Review your current policy wording and limits before identifying an actual gap.');
  const areas = [
    {title:'Stock protection', detail: amounts.stock === null ? 'Stock value is unknown. Confirm it before comparing cover.' : `Declared stock value: ₹${amounts.stock.toLocaleString('en-IN')}. Explore insured events and stock limits.`, status:amounts.stock === null ? 'Needs information' : 'Review cover'},
    {title:'Equipment protection', detail: amounts.equipment === null ? 'Equipment value is unknown.' : `Declared equipment value: ₹${amounts.equipment.toLocaleString('en-IN')}. Check repair, replacement and excess terms.`, status:amounts.equipment === null ? 'Needs information' : 'Review cover'},
    {title:'Premises and liability', detail:'Confirm whether you rent or own the shop, building value, and any customer or employee exposures.',status:'Needs information'}
  ];
  return {mode:'rules-demo', merchant:{name,type:input.type,existingCover:input.existingCover}, amounts, areas, questions, notice:'Educational demo. These are review areas, not verified coverage gaps, insurer quotes or underwriting decisions.'};
}
