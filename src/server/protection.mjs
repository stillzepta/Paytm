export const plans = [
 {id:'stock',name:'Stock Essentials',annualPaise:365000,stockLimit:300000,equipmentLimit:0,description:'Illustrative fire and burglary cover for declared stock.'},
 {id:'shop',name:'Shop Plus',annualPaise:730000,stockLimit:500000,equipmentLimit:100000,description:'Illustrative stock and equipment fire and burglary cover.'},
 {id:'complete',name:'Shop Extended',annualPaise:1095000,stockLimit:1000000,equipmentLimit:300000,description:'Higher illustrative stock and equipment limits.'}
].map(p=>({...p,exclusions:['Wear and tear','Unexplained disappearance'],excess:'Illustrative ₹5,000 per claim',source:'Synthetic demo catalogue; not an insurer product'}));
export function currentStatus(input = {}, now = new Date()) {
 const condition = input.condition ?? 'unknown';
 const insurance = input.insurance ?? 'unknown';
 if (!['unknown','no-visible-damage','visible-damage'].includes(condition)) throw new Error('Choose a valid shop condition.');
 if (!['unknown','yes','no'].includes(insurance)) throw new Error('Choose an insurance status.');
 function parseDate(value) {
  if (!value) return null;
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new Error('Enter a valid policy date.');
  const date = new Date(value + 'T00:00:00Z');
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0,10) !== value) throw new Error('Enter a valid policy date.');
  return value;
 }
 const start = insurance === 'yes' ? parseDate(input.startDate) : null;
 const end = insurance === 'yes' ? parseDate(input.endDate) : null;
 if (start && end && start > end) throw new Error('Policy end date must follow its start date.');
 const today = new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'}).format(now);
 let policyTimeline = 'Dates not supplied';
 if (insurance === 'no') policyTimeline = 'No insurance reported';
 else if (insurance === 'yes' && start && end) policyTimeline = today < start ? 'Reported policy period has not started' : today > end ? 'Reported policy period has ended' : 'Within reported policy dates — validity unverified';
 return {source:'merchant-reported',checkedAt:now.toISOString(),policyStatus:'Unverified',policyTimeline,
 shopCondition:condition === 'visible-damage' ? 'Visible damage reported — review required' : condition === 'no-visible-damage' ? 'No visible damage reported — not independently assessed' : 'Condition unknown',
 photoReview:'Not performed; photos remain on your device',coverageActive:null,
 nextStep:condition === 'visible-damage' ? 'Document the existing damage for review. New cover must not be presented as covering an existing loss.' : insurance === 'yes' ? 'Verify the policy with the insurer and review limits and exclusions before suggesting additional cover.' : 'Confirm asset details and condition before requesting insurer quotations.'};
}
export function preview(input){
 const plan=plans.find(p=>p.id===input?.planId);
 if(!plan)throw new Error('Select a valid plan.');
 if(typeof input.balancePaise!=='number'||!Number.isSafeInteger(input.balancePaise)||input.balancePaise<0||input.balancePaise>1e11)throw new Error('Enter a valid settlement amount.');
 if(input.consent!==true)throw new Error('Confirm the simulation consent first.');
 const dailyPaise=Math.ceil(plan.annualPaise/365);
 const sufficient=input.balancePaise>=dailyPaise;
 return {source:'simulation',planId:plan.id,dailyPaise,deductedPaise:sufficient?dailyPaise:0,remainingPaise:input.balancePaise-(sufficient?dailyPaise:0),status:sufficient?'Simulated deduction':'Skipped: insufficient settlement',coverageActive:false,notice:'No funds moved. Daily collection is a proposed partner-dependent feature; selection and collection do not activate insurance.'};
}
