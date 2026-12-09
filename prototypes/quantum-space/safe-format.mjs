// Offline rendering contract: no HTML parsing, network requests or executable content.
// A UI must render text via textContent, and links via an explicit confirmation controller.
const origins=new Set(['https://synsentia.org','https://www.synsentia.org']);
const colors=new Set(['default','blue','green','purple','orange','red']);
export function classifyLink(raw){
  const blocked=reason=>({kind:'blocked',reason});
  if(typeof raw!=='string'||raw.length>2048||!raw.length||/[\s\\\p{Cc}\p{Cf}]/u.test(raw))return blocked('invalid-url');
  if(!/^https:\/\//i.test(raw))return blocked('https-required');
  let u;try{u=new URL(raw)}catch{return blocked('invalid-url')}
  if(u.protocol!=='https:'||u.username||u.password||u.port)return blocked('unsafe-authority');
  // ASCII hostname is canonicalized by URL; show punycode, not a potentially deceptive Unicode label.
  if(!u.hostname.includes('.')||u.hostname.endsWith('.')||u.hostname.startsWith('['))return blocked('invalid-host');
  if(/^(?:\d+\.)+\d+$/.test(u.hostname))return blocked('ip-literal');
  if(u.hostname==='localhost'||/\.(?:localhost|local|internal|test|invalid)$/.test(u.hostname))return blocked('local-host');
  return {kind:origins.has(u.origin)?'internal':'external',url:u.href,domain:u.hostname,
    confirmationRequired:!origins.has(u.origin),referrerPolicy:'no-referrer',rel:'noopener noreferrer'};
}
// Structured segments deliberately avoid arbitrary CSS, raw markup, recursive nesting or HTML.
// The caller must reject invalid content; no silently rewritten author text.
export function validateSegments(segments){
  if(!Array.isArray(segments)||segments.length<1||segments.length>100)return {ok:false,code:'invalid-segments'};
  const result=[];let size=0;
  for(const s of segments){
    if(!s||typeof s!=='object'||Array.isArray(s)||Object.keys(s).some(k=>!['text','bold','italic','underline','highlight','color','link','code'].includes(k)))return {ok:false,code:'invalid-segment'};
    if(typeof s.text!=='string'||s.text.length>8000||/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]/u.test(s.text))return {ok:false,code:'invalid-text'};
    size+=[...s.text].length;if(size>4000)return {ok:false,code:'too-long'};
    for(const k of ['bold','italic','underline','highlight','code'])if(s[k]!==undefined&&typeof s[k]!=='boolean')return {ok:false,code:'invalid-style'};
    if(s.color!==undefined&&!colors.has(s.color))return {ok:false,code:'invalid-color'};
    const link=s.link===undefined?null:classifyLink(s.link);
    if(link?.kind==='blocked')return {ok:false,code:link.reason};
    result.push({text:s.text,bold:!!s.bold,italic:!!s.italic,underline:!!s.underline,highlight:!!s.highlight,code:!!s.code,color:s.color||'default',link});
  }
  return {ok:true,segments:result};
}
