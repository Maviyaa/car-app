'use strict';
// The caller is a short-lived workflow identity, never a personal GitHub credential.
const ISSUER='https://token.actions.githubusercontent.com';
const AUDIENCE='https://car-app-psi-rose.vercel.app/api/publish';
const ACCOUNT='Maviyaa/car-app', BRANCH='refs/heads/main';
const WORKFLOW=ACCOUNT+'/.github/workflows/publish-android.yml@'+BRANCH;
let remote;
async function verifyAction(header, keys) {
  const token=/^Bearer ([\w.-]{150,12288})$/.exec(header||'')?.[1];
  if(!token)throw Error('Missing identity');
  const {createRemoteJWKSet,jwtVerify}=await import('jose');
  if(!keys)remote??=createRemoteJWKSet(new URL(ISSUER+'/.well-known/jwks'),{timeoutDuration:7000,cooldownDuration:30000});
  const {payload:p}=await jwtVerify(token,keys||remote,{
    algorithms:['RS256'],issuer:ISSUER,audience:AUDIENCE,clockTolerance:15,
    requiredClaims:['exp','iat','nbf','sub','run_id','run_attempt','sha','workflow_ref'],
    maxTokenAge:600
  });
  if(p.repository!==ACCOUNT || String(p.repository_id)!=='1519566253' ||
     String(p.repository_owner_id)!=='96419398'|| p.ref!==BRANCH || p.workflow_ref!==WORKFLOW ||
     (p.job_workflow_ref && p.job_workflow_ref!==WORKFLOW) ||
     !['workflow_dispatch','schedule'].includes(p.event_name) || !/^[a-f0-9]{40}$/.test(p.sha) ||
     !/^[1-9]\d{0,22}$/.test(p.run_id) || !/^[1-9]\d{0,6}$/.test(p.run_attempt))throw Error('Invalid identity');
  return {run:p.run_id+'-'+p.run_attempt,sha:p.sha};
}
module.exports={verifyAction};
