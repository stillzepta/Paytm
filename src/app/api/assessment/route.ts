import { assess } from '../../../server/assessment.mjs';
export async function POST(request: Request) {
  try {
    const input = await request.json();
    return Response.json(assess(input));
  } catch (error) {
    return Response.json({error: error instanceof Error ? error.message : 'Invalid request'}, {status:400});
  }
}
