// Accessible, silent, optional notification mascot; content-free state only.
export function createKittyDoorbell(){
 let enabled=false,mascot=false,label='',catVisible=false;
 return Object.freeze({configure(options){enabled=options.enabled===true;mascot=options.mascot===true;label='';catVisible=false},signal(r){if(!enabled||r?.ok!==true||(!r.newInvitations&&!r.newMessages))return false;label=r.newInvitations?'New invitation available.':'New conversation activity.';catVisible=mascot;return true},clear(){label='';catVisible=false},state(){return {enabled,mascot,label,catVisible}}});
}
