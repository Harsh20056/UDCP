'use strict';

const { maskEmail, maskIp } = require('../utils/privacy');

const FAILED = /^Failed login for (\S+) from (\S+): /;

/** Hides the email and internet address in failed logins recorded before they were hidden on saving. */
module.exports = {
  async up(queryInterface, Sequelize) {
    const { sequelize } = queryInterface;
    const rows = await sequelize.query("SELECT id, details FROM audit_logs WHERE action = 'USER_LOGIN_FAILED'", { type: Sequelize.QueryTypes.SELECT });
    for (const { id, details } of rows) {
      const hidden = details?.replace(FAILED, (_, email, ip) => `Failed login for ${maskEmail(email)} from ${maskIp(ip)}: `);
      if (hidden && hidden !== details) {
        await sequelize.query('UPDATE audit_logs SET details = :hidden WHERE id = :id', { replacements: { id, hidden } });
      }
    }
  },

  // What was hidden is gone for good
  async down() {},
};
