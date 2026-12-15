import {plans} from '../../../server/protection.mjs';
export async function GET(){return Response.json({source:'mock',plans})}
