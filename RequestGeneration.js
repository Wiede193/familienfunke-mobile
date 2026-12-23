// Ignore outdated account-bound HTTP results. Both the active account AND
// the request generation must still match before publishing data to the UI.
export function isCurrentRequest(activeAccount,requestAccount,activeGeneration,requestGeneration){
  return !!requestAccount && activeAccount===requestAccount &&
    Number.isInteger(activeGeneration) && activeGeneration===requestGeneration;
}

// A late startup read must never undo a sign-out or a newer login.
export function watchSession(auth,publish,report){
  let active=true, observed=false;
  const {data:{subscription}}=auth.onAuthStateChange((_event,next)=>{
    if(!active)return;
    observed=true;
    publish(next);
  });
  const failed=error=>{
    if(!active||observed)return;
    publish(null);
    report(error);
  };
  auth.getSession().then(({data,error})=>{
    if(!active||observed)return;
    if(error)return failed(error);
    publish(data?.session||null);
  },failed);
  return ()=>{active=false;subscription.unsubscribe();};
}
