'use strict';

module.exports = (sequelize, DataTypes) => {
  const User = sequelize.define('User', {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    name: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    email: {
      type: DataTypes.STRING,
      allowNull: false,
      unique: true,
    },
    password_hash: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    role: {
      type: DataTypes.ENUM('admin', 'department_planner', 'approver', 'field_engineer', 'public_viewer'),
      allowNull: false,
    },
    department: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    status: {
      type: DataTypes.ENUM('ACTIVE', 'PENDING_APPROVAL', 'REJECTED', 'DISABLED'),
      allowNull: false,
      defaultValue: 'ACTIVE',
    },
    designation: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    phone: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    notification_preferences: {
      type: DataTypes.JSONB,
      allowNull: true,
    },
    token_version: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0,
    },
  }, {
    tableName: 'users',
    underscored: true,
    timestamps: true,
  });

  /** The user without the fields that must never leave the server. */
  User.prototype.toSafeJSON = function toSafeJSON() {
    const { password_hash, token_version, ...safe } = this.toJSON();
    return safe;
  };

  return User;
};
