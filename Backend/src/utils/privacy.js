// The admin and planner demo logins are public, so any visitor can read what staff see.
// Contact details are therefore partly hidden before they leave the server.

/** harsh@example.com becomes h***@example.com */
const maskEmail = (email) => email && email.replace(/^(.)[^@]*/, '$1***');

/** Only the last two digits stay */
const maskPhone = (phone) => phone && `***${phone.length > 4 ? phone.slice(-2) : ''}`;

/** 203.0.113.50 becomes 203.0.*.*, and an IPv6 address keeps its first two groups */
function maskIp(ip) {
  const v4 = /(\d+\.\d+)\.\d+\.\d+$/.exec(ip || '');
  if (v4) return `${v4[1]}.*.*`;
  return ip ? `${ip.split(':').slice(0, 2).join(':')}:*` : 'an unknown address';
}

const maskContact = (person) => ({ ...person, email: maskEmail(person.email), phone: maskPhone(person.phone) });

module.exports = { maskEmail, maskPhone, maskIp, maskContact };
