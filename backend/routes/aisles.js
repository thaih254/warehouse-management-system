// backend/routes/aisles.js
const express = require('express');
const router = express.Router();
const db = require('../models');
const { Op } = require('sequelize');
const { auth, authorize, isManager } = require('../middleware/auth');

// ===== Get all aisles =====
router.get('/', auth, authorize('admin', 'manager', 'warehouse_staff', 'qc_staff', 'inventory_staff'), async (req, res) => {
  try {
    const {
      page = 1,
      limit = 20,
      zoneId,
      status,
      search
    } = req.query;

    const offset = (page - 1) * limit;
    const where = {};

    if (zoneId) where.zoneId = zoneId;
    if (status) where.status = status;
    if (search) {
      where[Op.or] = [
        { code: { [Op.iLike]: `%${search}%` } },
        { name: { [Op.iLike]: `%${search}%` } }
      ];
    }

    const { count, rows } = await db.Aisle.findAndCountAll({
      where,
      include: [
        {
          model: db.Zone,
          as: 'zone',
          attributes: ['id', 'code', 'name'],
          include: [{
            model: db.Warehouse,
            as: 'warehouse',
            attributes: ['id', 'code', 'name']
          }]
        },
        {
          model: db.Rack,
          as: 'racks',
          attributes: ['id', 'code', 'name', 'status']
        }
      ],
      order: [['sequence', 'ASC'], ['code', 'ASC']],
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
    console.error('Get aisles error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// ===== Get aisle by ID =====
router.get('/:id', auth, authorize('admin', 'manager', 'warehouse_staff', 'qc_staff', 'inventory_staff'), async (req, res) => {
  try {
    const aisle = await db.Aisle.findByPk(req.params.id, {
      include: [
        {
          model: db.Zone,
          as: 'zone',
          include: [{
            model: db.Warehouse,
            as: 'warehouse'
          }]
        },
        {
          model: db.Rack,
          as: 'racks',
          include: [{
            model: db.Bin,
            as: 'bins',
            attributes: ['id', 'code', 'status', 'currentQty']
          }]
        }
      ]
    });

    if (!aisle) {
      return res.status(404).json({ success: false, error: 'Aisle not found' });
    }

    res.json({ success: true, data: aisle });
  } catch (error) {
    console.error('Get aisle error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// ===== Create aisle =====
router.post('/', auth, isManager, async (req, res) => {
  const transaction = await db.sequelize.transaction();

  try {
    const {
      zoneId,
      code,
      name,
      sequence,
      width,
      length,
      status,
      notes
    } = req.body;

    if (!zoneId || !code || !name) {
      await transaction.rollback();
      return res.status(400).json({
        success: false,
        error: 'Missing required fields: zoneId, code, name'
      });
    }

    // Check zone exists
    const zone = await db.Zone.findByPk(zoneId);
    if (!zone) {
      await transaction.rollback();
      return res.status(404).json({
        success: false,
        error: 'Zone not found'
      });
    }

    // Check if aisle code already exists in this zone
    const existing = await db.Aisle.findOne({
      where: { zoneId, code }
    });

    if (existing) {
      await transaction.rollback();
      return res.status(400).json({
        success: false,
        error: 'Aisle code already exists in this zone'
      });
    }

    const aisle = await db.Aisle.create({
      zoneId,
      code,
      name,
      sequence: sequence || 0,
      width,
      length,
      status: status || 'active',
      notes
    }, { transaction });

    await transaction.commit();

    const completeAisle = await db.Aisle.findByPk(aisle.id, {
      include: [{ model: db.Zone, as: 'zone' }]
    });

    res.status(201).json({
      success: true,
      message: 'Aisle created successfully',
      data: completeAisle
    });
  } catch (error) {
    await transaction.rollback();
    console.error('Create aisle error:', error);
    res.status(400).json({ success: false, error: error.message });
  }
});

// ===== Update aisle =====
router.put('/:id', auth, isManager, async (req, res) => {
  try {
    const aisle = await db.Aisle.findByPk(req.params.id);

    if (!aisle) {
      return res.status(404).json({ success: false, error: 'Aisle not found' });
    }

    const { code, name, sequence, width, length, status, notes } = req.body;

    // Check if new code already exists in zone (if changing code)
    if (code && code !== aisle.code) {
      const existing = await db.Aisle.findOne({
        where: {
          zoneId: aisle.zoneId,
          code
        }
      });

      if (existing) {
        return res.status(400).json({
          success: false,
          error: 'Aisle code already exists in this zone'
        });
      }
    }

    await aisle.update({
      code: code || aisle.code,
      name: name || aisle.name,
      sequence: sequence !== undefined ? sequence : aisle.sequence,
      width: width !== undefined ? width : aisle.width,
      length: length !== undefined ? length : aisle.length,
      status: status || aisle.status,
      notes: notes !== undefined ? notes : aisle.notes
    });

    const updatedAisle = await db.Aisle.findByPk(aisle.id, {
      include: [{ model: db.Zone, as: 'zone' }]
    });

    res.json({
      success: true,
      message: 'Aisle updated successfully',
      data: updatedAisle
    });
  } catch (error) {
    console.error('Update aisle error:', error);
    res.status(400).json({ success: false, error: error.message });
  }
});

// ===== Delete aisle =====
router.delete('/:id', auth, isManager, async (req, res) => {
  const transaction = await db.sequelize.transaction();

  try {
    const aisle = await db.Aisle.findByPk(req.params.id);

    if (!aisle) {
      await transaction.rollback();
      return res.status(404).json({ success: false, error: 'Aisle not found' });
    }

    // Check if aisle has racks
    const rackCount = await db.Rack.count({ where: { aisleId: aisle.id } });
    if (rackCount > 0) {
      await transaction.rollback();
      return res.status(400).json({
        success: false,
        error: 'Cannot delete aisle with existing racks. Delete racks first.'
      });
    }

    await aisle.destroy({ transaction });
    await transaction.commit();

    res.json({
      success: true,
      message: 'Aisle deleted successfully'
    });
  } catch (error) {
    await transaction.rollback();
    console.error('Delete aisle error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// ===== Get aisle statistics =====
router.get('/:id/stats', auth, authorize('admin', 'manager', 'warehouse_staff'), async (req, res) => {
  try {
    const aisle = await db.Aisle.findByPk(req.params.id);

    if (!aisle) {
      return res.status(404).json({ success: false, error: 'Aisle not found' });
    }

    // Count racks
    const rackCount = await db.Rack.count({ where: { aisleId: aisle.id } });

    // Count bins
    const binCount = await db.Bin.count({
      include: [{
        model: db.Rack,
        as: 'rack',
        where: { aisleId: aisle.id }
      }]
    });

    const emptyBins = await db.Bin.count({
      where: { status: 'empty' },
      include: [{
        model: db.Rack,
        as: 'rack',
        where: { aisleId: aisle.id }
      }]
    });

    const occupiedBins = binCount - emptyBins;
    const utilizationRate = binCount > 0 ? ((occupiedBins / binCount) * 100).toFixed(2) : 0;

    res.json({
      success: true,
      data: {
        aisle,
        stats: {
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
    console.error('Get aisle stats error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

module.exports = router;