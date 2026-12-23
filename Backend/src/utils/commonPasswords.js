// Passwords of 8 or more characters that top the published lists of leaked passwords.
// Compared in lowercase.
module.exports = new Set([
  '12345678', '123456789', '1234567890', '0123456789', '87654321', '987654321', '11111111', '00000000',
  '12341234', '11223344', '1q2w3e4r', '1q2w3e4r5t', '1qaz2wsx', 'qwertyui', 'qwertyuiop', 'qwerty123',
  'qwerty12', 'asdfghjk', 'asdfghjkl', 'zxcvbnm1', 'password', 'password1', 'password12', 'password123',
  'passw0rd', 'p@ssw0rd', 'p@ssword', 'pass1234', 'pass@123', 'password@123', 'abcd1234', 'abc12345',
  'abcdefgh', 'abcd@1234', 'admin123', 'admin1234', 'administrator', 'welcome1', 'welcome123', 'welcome@123',
  'iloveyou', 'sunshine', 'princess', 'football', 'baseball', 'superman', 'letmein1', 'trustno1',
  'india123', 'india@123', 'bhopal123', 'bhopal@123', 'changeme', 'test1234',
]);
