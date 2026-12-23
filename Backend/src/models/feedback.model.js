'use strict';

/** Feedback sent from the public website, with or without a project. */
module.exports = (sequelize, DataTypes) => {
  const Feedback = sequelize.define('Feedback', {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    project_id: DataTypes.UUID,
    category: {
      type: DataTypes.STRING(20),
      allowNull: false,
    },
    name: DataTypes.STRING(100),
    email: DataTypes.STRING(254),
    phone: DataTypes.STRING(20),
    message: {
      type: DataTypes.TEXT,
      allowNull: false,
    },
    reviewed_by: DataTypes.UUID,
    reviewed_at: DataTypes.DATE,
  }, {
    tableName: 'feedback',
    underscored: true,
    timestamps: true,
  });

  return Feedback;
};
