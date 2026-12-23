'use strict';

/**
 * Storage for citizen feedback, notification preferences, escalated approvals,
 * stopped accounts and ending a person's other logins.
 *
 * @type {import('sequelize-cli').Migration}
 */
module.exports = {
  async up(queryInterface, Sequelize) {
    const userRef = {
      type: Sequelize.UUID,
      allowNull: true,
      references: { model: 'users', key: 'id' },
      onUpdate: 'CASCADE',
      onDelete: 'SET NULL',
    };
    const timestamp = { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.fn('NOW') };

    await queryInterface.sequelize.query(`ALTER TYPE "enum_users_status" ADD VALUE IF NOT EXISTS 'DISABLED'`);
    await queryInterface.addColumn('users', 'notification_preferences', { type: Sequelize.JSONB, allowNull: true });
    // Part of every login token: raising it ends all of a person's logins
    await queryInterface.addColumn('users', 'token_version', { type: Sequelize.INTEGER, allowNull: false, defaultValue: 0 });

    await queryInterface.addColumn('approvals', 'escalated_at', { type: Sequelize.DATE, allowNull: true });
    await queryInterface.addColumn('approvals', 'escalated_by', userRef);
    await queryInterface.addColumn('approvals', 'escalation_note', { type: Sequelize.TEXT, allowNull: true });

    await queryInterface.createTable('feedback', {
      id: { type: Sequelize.UUID, defaultValue: Sequelize.UUIDV4, primaryKey: true, allowNull: false },
      project_id: {
        type: Sequelize.UUID,
        allowNull: true,
        references: { model: 'projects', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL',
      },
      category: { type: Sequelize.STRING(20), allowNull: false },
      name: { type: Sequelize.STRING(100), allowNull: true },
      email: { type: Sequelize.STRING(254), allowNull: true },
      phone: { type: Sequelize.STRING(20), allowNull: true },
      message: { type: Sequelize.TEXT, allowNull: false },
      reviewed_by: userRef,
      reviewed_at: { type: Sequelize.DATE, allowNull: true },
      created_at: timestamp,
      updated_at: timestamp,
    });
    await queryInterface.addIndex('feedback', ['created_at']);
  },

  async down(queryInterface) {
    await queryInterface.dropTable('feedback');
    await queryInterface.removeColumn('approvals', 'escalation_note');
    await queryInterface.removeColumn('approvals', 'escalated_by');
    await queryInterface.removeColumn('approvals', 'escalated_at');
    await queryInterface.removeColumn('users', 'token_version');
    await queryInterface.removeColumn('users', 'notification_preferences');
    // Postgres can't remove DISABLED from the list of statuses, so keep those accounts blocked
    await queryInterface.sequelize.query(`UPDATE users SET status = 'REJECTED' WHERE status = 'DISABLED'`);
  },
};
