module.exports = (sequelize, DataTypes) => {
  const Rack = sequelize.define(
    'Rack',
    {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
      },
      aisleId: {
        type: DataTypes.UUID,
        allowNull: false,
      },
      code: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      name: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      sequence: {
        type: DataTypes.INTEGER,
        defaultValue: 0,
      },
      levels: {
        type: DataTypes.INTEGER,
        defaultValue: 5,
      },
      maxWeight: {
        type: DataTypes.DECIMAL(10, 2),
      },
      width: {
        type: DataTypes.DECIMAL(10, 2),
      },
      height: {
        type: DataTypes.DECIMAL(10, 2),
      },
      depth: {
        type: DataTypes.DECIMAL(10, 2),
      },
      status: {
        type: DataTypes.ENUM('active', 'inactive', 'maintenance'),
        defaultValue: 'active',
      },
      notes: {
        type: DataTypes.TEXT,
      },
    },
    {
      tableName: 'racks',
      timestamps: true,
    }
  );

  Rack.associate = (models) => {
    Rack.belongsTo(models.Aisle, {
      foreignKey: 'aisleId',
      as: 'aisle'
    });
    Rack.hasMany(models.Bin, {
      foreignKey: 'rackId',
      as: 'bins',
      onDelete: 'CASCADE'
    });
  };

  return Rack;
};