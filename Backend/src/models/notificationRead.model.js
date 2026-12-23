'use strict';

/** One row per person and notification they have read. */
module.exports = (sequelize, DataTypes) => {
  const NotificationRead = sequelize.define('NotificationRead', {
    user_id: {
      type: DataTypes.UUID,
      primaryKey: true,
    },
    notification_id: {
      type: DataTypes.UUID,
      primaryKey: true,
    },
    read_at: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW,
    },
  }, {
    tableName: 'notification_reads',
    underscored: true,
    timestamps: false,
  });

  return NotificationRead;
};
