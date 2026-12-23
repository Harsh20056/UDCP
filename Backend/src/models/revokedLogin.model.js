'use strict';

/** Logins ended by logging out, kept until their token would have expired anyway. */
module.exports = (sequelize, DataTypes) => {
  const RevokedLogin = sequelize.define('RevokedLogin', {
    id: {
      type: DataTypes.UUID, // the token's own ID (jti)
      primaryKey: true,
    },
    expires_at: {
      type: DataTypes.DATE,
      allowNull: false,
    },
  }, {
    tableName: 'revoked_logins',
    underscored: true,
    timestamps: false,
  });

  return RevokedLogin;
};
