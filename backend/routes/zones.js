// backend/routes/zones.js
const express = require('express');
const router = express.Router();
const db = require('../models');
const { Op } = require('sequelize');
const { auth, authorize, isManager } = require('../middleware/auth');

// ============================================
// PHÂN QUYỀN:
// - Admin & Manager: Toàn quyền
// - warehouse_staff: Xem và quản lý
// - qc_staff, inventory_staff: Chỉ xem
// ============================================

// ===== Get all zones =====
router.get('/', auth, authorize('admin', 'manager', 'warehouse_staff', 'qc_staff', 'inventory_staff'), async (req, res) => {
  try {
    const {
      page = 1,
      limit = 20,
      warehouseId,
      status,
      type,
      temperature,
      search
    } = req.query;

    const offset = (page - 1) * limit;
    const where = {};

    if (warehouseId) where.warehouseId = warehouseId;
    if (status) where.status = status;
    if (type) where.type = type;
    if (temperature) where.temperature = temperature;
    if (search) {
      where[Op.or] = [
        { code: { [Op.iLike]: `%${search}%` } },
        { name: { [Op.iLike]: `%${search}%` } }
      ];
    }

    const { count, rows } = await db.Zone.findAndCountAll({
      where,
      include: [
        {
          model: db.Warehouse,
          as: 'warehouse',
          attributes: ['id', 'code', 'name']
        },
        {
          model: db.Aisle,
          as: 'aisles',
          attributes: ['id', 'code', 'name', 'status']
        }
      ],
      order: [['code', 'ASC']],
      limit: parseInt(limit),
      offset: parseInt(offset)
    });

    res.json({
      success: true,
      data: rows,
      pagination: {
        total: count,
        page: parseInt(page),
        limit: parseInt(limit),
        totalPages: Math.ceil(count / limit)
      }
    });
  } catch (error) {
    console.error('Get zones error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// ===== Get zone by ID =====
router.get('/:id', auth, authorize('admin', 'manager', 'warehouse_staff', 'qc_staff', 'inventory_staff'), async (req, res) => {
  try {
    const zone = await db.Zone.findByPk(req.params.id, {
      include: [
        {
          model: db.Warehouse,
          as: 'warehouse'
        },
        {
          model: db.Aisle,
          as: 'aisles',
          include: [
            {
              model: db.Rack,
              as: 'racks',
              include: [
                {
                  model: db.Bin,
                  as: 'bins',
                  attributes: ['id', 'code', 'status', 'currentQty']
                }
              ]
            }
          ]
        }
      ]
    });

    if (!zone) {
      return res.status(404).json({ success: false, error: 'Zone not found' });
    }

    res.json({ success: true, data: zone });
  } catch (error) {
    console.error('Get zone error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// ===== Create zone =====
router.post('/', auth, isManager, async (req, res) => {
  const transaction = await db.sequelize.transaction();

  try {
    const {
      warehouseId,
      code,
      name,
      type,
      temperature,
      capacity,
      status,
      notes
    } = req.body;

    if (!warehouseId || !code || !name) {
      await transaction.rollback();
      return res.status(400).json({
        success: false,
        error: 'Missing required fields: warehouseId, code, name'
      });
    }

    // Check warehouse exists
    const warehouse = await db.Warehouse.findByPk(warehouseId);
    if (!warehouse) {
      await transaction.rollback();
      return res.status(404).json({
        success: false,
        error: 'Warehouse not found'
      });
    }

    // Check if zone code already exists in this warehouse
    const existing = await db.Zone.findOne({
      where: { warehouseId, code }
    });

    if (existing) {
      await transaction.rollback();
      return res.status(400).json({
        success: false,
        error: 'Zone code already exists in this warehouse'
      });
    }

    const zone = await db.Zone.create({
      warehouseId,
      code,
      name,
      type: type || 'storage',
      temperature: temperature || 'ambient',
      capacity,
      status: status || 'active',
      notes
    }, { transaction });

    await transaction.commit();

    const completeZone = await db.Zone.findByPk(zone.id, {
      include: [{ model: db.Warehouse, as: 'warehouse' }]
    });

    res.status(201).json({
      success: true,
      message: 'Zone created successfully',
      data: completeZone
    });
  } catch (error) {
    await transaction.rollback();
    console.error('Create zone error:', error);
    res.status(400).json({ success: false, error: error.message });
  }
});

// ===== Update zone =====
router.put('/:id', auth, isManager, async (req, res) => {
  try {
    const zone = await db.Zone.findByPk(req.params.id);

    if (!zone) {
      return res.status(404).json({ success: false, error: 'Zone not found' });
    }

    const { code, name, type, temperature, capacity, status, notes } = req.body;

    // Check if new code already exists in warehouse (if changing code)
    if (code && code !== zone.code) {
      const existing = await db.Zone.findOne({
        where: {
          warehouseId: zone.warehouseId,
          code
        }
      });

      if (existing) {
        return res.status(400).json({
          success: false,
          error: 'Zone code already exists in this warehouse'
        });
      }
    }

    await zone.update({
      code: code || zone.code,
      name: name || zone.name,
      type: type || zone.type,
      temperature: temperature || zone.temperature,
      capacity: capacity !== undefined ? capacity : zone.capacity,
      status: status || zone.status,
      notes: notes !== undefined ? notes : zone.notes
    });

    const updatedZone = await db.Zone.findByPk(zone.id, {
      include: [{ model: db.Warehouse, as: 'warehouse' }]
    });

    res.json({
      success: true,
      message: 'Zone updated successfully',
      data: updatedZone
    });
  } catch (error) {
    console.error('Update zone error:', error);
    res.status(400).json({ success: false, error: error.message });
  }
});

// ===== Delete zone =====
router.delete('/:id', auth, isManager, async (req, res) => {
  const transaction = await db.sequelize.transaction();

  try {
    const zone = await db.Zone.findByPk(req.params.id);

    if (!zone) {
      await transaction.rollback();
      return res.status(404).json({ success: false, error: 'Zone not found' });
    }

    // Check if zone has aisles
    const aisleCount = await db.Aisle.count({ where: { zoneId: zone.id } });
    if (aisleCount > 0) {
      await transaction.rollback();
      return res.status(400).json({
        success: false,
        error: 'Cannot delete zone with existing aisles. Delete aisles first.'
      });
    }

    await zone.destroy({ transaction });
    await transaction.commit();

    res.json({
      success: true,
      message: 'Zone deleted successfully'
    });
  } catch (error) {
    await transaction.rollback();
    console.error('Delete zone error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// ===== Get zone statistics =====
router.get('/:id/stats', auth, authorize('admin', 'manager', 'warehouse_staff'), async (req, res) => {
  try {
    const zone = await db.Zone.findByPk(req.params.id);

    if (!zone) {
      return res.status(404).json({ success: false, error: 'Zone not found' });
    }

    // Count aisles, racks, bins
    const aisleCount = await db.Aisle.count({ where: { zoneId: zone.id } });

    const rackCount = await db.Rack.count({
      include: [{
        model: db.Aisle,
        as: 'aisle',
        where: { zoneId: zone.id }
      }]
    });

    const binCount = await db.Bin.count({
      include: [{
        model: db.Rack,
        as: 'rack',
        include: [{
          model: db.Aisle,
          as: 'aisle',
          where: { zoneId: zone.id }
        }]
      }]
    });

    const emptyBins = await db.Bin.count({
      where: { status: 'empty' },
      include: [{
        model: db.Rack,
        as: 'rack',
        include: [{
          model: db.Aisle,
          as: 'aisle',
          where: { zoneId: zone.id }
        }]
      }]
    });

    const occupiedBins = binCount - emptyBins;
    const utilizationRate = binCount > 0 ? ((occupiedBins / binCount) * 100).toFixed(2) : 0;

    res.json({
      success: true,
      data: {
        zone,
        stats: {
          aisles: aisleCount,
          racks: rackCount,
          bins: {
            total: binCount,
            empty: emptyBins,
            occupied: occupiedBins
          },
          utilizationRate: `${utilizationRate}%`
        }
      }
    });
  } catch (error) {
    console.error('Get zone stats error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

module.exports = router;