module.exports = (sequelize, DataTypes) => {
  const Zone = sequelize.define(
    'Zone',
    {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
      },
      warehouseId: {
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
      type: {
        type: DataTypes.ENUM('storage', 'picking', 'staging', 'receiving', 'shipping', 'return', 'quarantine'),
        defaultValue: 'storage',
      },
      temperature: {
        type: DataTypes.ENUM('ambient', 'cold', 'frozen'),
        defaultValue: 'ambient',
      },
      capacity: {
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
      tableName: 'zones',
      timestamps: true,
    }
  );

  Zone.associate = (models) => {
    Zone.belongsTo(models.Warehouse, {
      foreignKey: 'warehouseId',
      as: 'warehouse'
    });
    Zone.hasMany(models.Aisle, {
      foreignKey: 'zoneId',
      as: 'aisles',
      onDelete: 'CASCADE'
    });
  };

  return Zone;
};