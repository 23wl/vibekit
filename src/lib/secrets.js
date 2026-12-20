export const SECRET_PATTERNS = [
  {name:"AWS Access Key",regex:/AKIA[0-9A-Z]{16}/g},
  {name:"GitHub Token",regex:/gh[pousr]_[A-Za-z0-9]{36,}/g},
  {name:"Private Key",regex:/-----BEGIN (?:RSA |EC |DSA |OPENSSH )?PRIVATE KEY-----/g},
  {name:"JWT",regex:/eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/g},
  {name:"Stripe Secret Key",regex:/sk_(live|test)_[A-Za-z0-9]{24,}/g},
  {name:"Google API Key",regex:/AIza[0-9A-Za-z_-]{35}/g},
  {name:"Database URL with creds",regex:/(postgres|mysql|mongodb|redis):\/\/[^:\s]+:[^@\s]+@/gi},
];
export function scanText(text){const out=[];for(const p of SECRET_PATTERNS){p.regex.lastIndex=0;let m;while((m=p.regex.exec(text))!==null)out.push({name:p.name,match:m[0].slice(0,50)});}return out;}
