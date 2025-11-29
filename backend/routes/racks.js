// backend/routes/racks.js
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

// ===== Get all racks =====
router.get('/', auth, authorize('admin', 'manager', 'warehouse_staff', 'qc_staff', 'inventory_staff'), async (req, res) => {
  try {
    const {
      page = 1,
      limit = 20,
      aisleId,
      status,
      search
    } = req.query;

    const offset = (page - 1) * limit;
    const where = {};

    if (aisleId) where.aisleId = aisleId;
    if (status) where.status = status;
    if (search) {
      where[Op.or] = [
        { code: { [Op.iLike]: `%${search}%` } },
        { name: { [Op.iLike]: `%${search}%` } }
      ];
    }

    const { count, rows } = await db.Rack.findAndCountAll({
      where,
      include: [
        {
          model: db.Aisle,
          as: 'aisle',
          attributes: ['id', 'code', 'name'],
          include: [{
            model: db.Zone,
            as: 'zone',
            attributes: ['id', 'code', 'name'],
            include: [{
              model: db.Warehouse,
              as: 'warehouse',
              attributes: ['id', 'code', 'name']
            }]
          }]
        },
        {
          model: db.Bin,
          as: 'bins',
          attributes: ['id', 'code', 'status', 'currentQty']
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
    console.error('Get racks error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// ===== Get rack by ID =====
router.get('/:id', auth, authorize('admin', 'manager', 'warehouse_staff', 'qc_staff', 'inventory_staff'), async (req, res) => {
  try {
    const rack = await db.Rack.findByPk(req.params.id, {
      include: [
        {
          model: db.Aisle,
          as: 'aisle',
          include: [{
            model: db.Zone,
            as: 'zone',
            include: [{
              model: db.Warehouse,
              as: 'warehouse'
            }]
          }]
        },
        {
          model: db.Bin,
          as: 'bins',
          include: [
            {
              model: db.Product,
              as: 'product',
              attributes: ['id', 'sku', 'name']
            }
          ]
        }
      ]
    });

    if (!rack) {
      return res.status(404).json({ success: false, error: 'Rack not found' });
    }

    res.json({ success: true, data: rack });
  } catch (error) {
    console.error('Get rack error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// ===== Create rack =====
router.post('/', auth, isManager, async (req, res) => {
  const transaction = await db.sequelize.transaction();

  try {
    const {
      aisleId,
      code,
      name,
      sequence,
      levels,
      maxWeight,
      width,
      height,
      depth,
      status,
      notes
    } = req.body;

    if (!aisleId || !code || !name) {
      await transaction.rollback();
      return res.status(400).json({
        success: false,
        error: 'Missing required fields: aisleId, code, name'
      });
    }

    // Check aisle exists
    const aisle = await db.Aisle.findByPk(aisleId);
    if (!aisle) {
      await transaction.rollback();
      return res.status(404).json({
        success: false,
        error: 'Aisle not found'
      });
    }

    // Check if rack code already exists in this aisle
    const existing = await db.Rack.findOne({
      where: { aisleId, code }
    });

    if (existing) {
      await transaction.rollback();
      return res.status(400).json({
        success: false,
        error: 'Rack code already exists in this aisle'
      });
    }

    const rack = await db.Rack.create({
      aisleId,
      code,
      name,
      sequence: sequence || 0,
      levels: levels || 5,
      maxWeight,
      width,
      height,
      depth,
      status: status || 'active',
      notes
    }, { transaction });

    await transaction.commit();

    const completeRack = await db.Rack.findByPk(rack.id, {
      include: [{ model: db.Aisle, as: 'aisle' }]
    });

    res.status(201).json({
      success: true,
      message: 'Rack created successfully',
      data: completeRack
    });
  } catch (error) {
    await transaction.rollback();
    console.error('Create rack error:', error);
    res.status(400).json({ success: false, error: error.message });
  }
});

// ===== Update rack =====
router.put('/:id', auth, isManager, async (req, res) => {
  try {
    const rack = await db.Rack.findByPk(req.params.id);

    if (!rack) {
      return res.status(404).json({ success: false, error: 'Rack not found' });
    }

    const {
      code,
      name,
      sequence,
      levels,
      maxWeight,
      width,
      height,
      depth,
      status,
      notes
    } = req.body;

    // Check if new code already exists in aisle (if changing code)
    if (code && code !== rack.code) {
      const existing = await db.Rack.findOne({
        where: {
          aisleId: rack.aisleId,
          code
        }
      });

      if (existing) {
        return res.status(400).json({
          success: false,
          error: 'Rack code already exists in this aisle'
        });
      }
    }

    await rack.update({
      code: code || rack.code,
      name: name || rack.name,
      sequence: sequence !== undefined ? sequence : rack.sequence,
      levels: levels !== undefined ? levels : rack.levels,
      maxWeight: maxWeight !== undefined ? maxWeight : rack.maxWeight,
      width: width !== undefined ? width : rack.width,
      height: height !== undefined ? height : rack.height,
      depth: depth !== undefined ? depth : rack.depth,
      status: status || rack.status,
      notes: notes !== undefined ? notes : rack.notes
    });

    const updatedRack = await db.Rack.findByPk(rack.id, {
      include: [{ model: db.Aisle, as: 'aisle' }]
    });

    res.json({
      success: true,
      message: 'Rack updated successfully',
      data: updatedRack
    });
  } catch (error) {
    console.error('Update rack error:', error);
    res.status(400).json({ success: false, error: error.message });
  }
});

// ===== Delete rack =====
router.delete('/:id', auth, isManager, async (req, res) => {
  const transaction = await db.sequelize.transaction();

  try {
    const rack = await db.Rack.findByPk(req.params.id);

    if (!rack) {
      await transaction.rollback();
      return res.status(404).json({ success: false, error: 'Rack not found' });
    }

    // Check if rack has bins
    const binCount = await db.Bin.count({ where: { rackId: rack.id } });
    if (binCount > 0) {
      await transaction.rollback();
      return res.status(400).json({
        success: false,
        error: 'Cannot delete rack with existing bins. Delete bins first.'
      });
    }

    await rack.destroy({ transaction });
    await transaction.commit();

    res.json({
      success: true,
      message: 'Rack deleted successfully'
    });
  } catch (error) {
    await transaction.rollback();
    console.error('Delete rack error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// ===== Get rack statistics =====
router.get('/:id/stats', auth, authorize('admin', 'manager', 'warehouse_staff'), async (req, res) => {
  try {
    const rack = await db.Rack.findByPk(req.params.id);

    if (!rack) {
      return res.status(404).json({ success: false, error: 'Rack not found' });
    }

    // Count bins
    const binCount = await db.Bin.count({ where: { rackId: rack.id } });

    const emptyBins = await db.Bin.count({
      where: {
        rackId: rack.id,
        status: 'empty'
      }
    });

    const fullBins = await db.Bin.count({
      where: {
        rackId: rack.id,
        status: 'full'
      }
    });

    const partialBins = await db.Bin.count({
      where: {
        rackId: rack.id,
        status: 'partial'
      }
    });

    const blockedBins = await db.Bin.count({
      where: {
        rackId: rack.id,
        status: { [Op.in]: ['blocked', 'damaged', 'reserved'] }
      }
    });

    const occupiedBins = binCount - emptyBins - blockedBins;
    const utilizationRate = binCount > 0 ? ((occupiedBins / binCount) * 100).toFixed(2) : 0;

    res.json({
      success: true,
      data: {
        rack,
        stats: {
          bins: {
            total: binCount,
            empty: emptyBins,
            partial: partialBins,
            full: fullBins,
            blocked: blockedBins,
            occupied: occupiedBins
          },
          utilizationRate: `${utilizationRate}%`
        }
      }
    });
  } catch (error) {
    console.error('Get rack stats error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// ===== Generate bins for rack (Tự động tạo bins cho kệ) =====
router.post('/:id/generate-bins', auth, isManager, async (req, res) => {
  const transaction = await db.sequelize.transaction();

  try {
    const rack = await db.Rack.findByPk(req.params.id, {
      include: [{
        model: db.Aisle,
        as: 'aisle',
        include: [{
          model: db.Zone,
          as: 'zone',
          include: [{
            model: db.Warehouse,
            as: 'warehouse'
          }]
        }]
      }],
      transaction
    });

    if (!rack) {
      await transaction.rollback();
      return res.status(404).json({ success: false, error: 'Rack not found' });
    }

    const { 
      levels = rack.levels || 5, 
      positionsPerLevel = 10,
      binWidth,
      binHeight,
      binDepth,
      binCapacity
    } = req.body;

    const bins = [];
    const warehouse = rack.aisle.zone.warehouse;

    // Generate bins for each level and position
    for (let level = 1; level <= levels; level++) {
      for (let position = 1; position <= positionsPerLevel; position++) {
        const binCode = `${warehouse.code}-${rack.aisle.zone.code}-${rack.aisle.code}-${rack.code}-L${String(level).padStart(2, '0')}-P${String(position).padStart(2, '0')}`;
        
        // Check if bin already exists
        const existingBin = await db.Bin.findOne({
          where: { code: binCode },
          transaction
        });

        if (!existingBin) {
          const bin = await db.Bin.create({
            rackId: rack.id,
            code: binCode,
            level,
            position,
            barcode: binCode,
            width: binWidth,
            height: binHeight,
            depth: binDepth,
            capacity: binCapacity,
            status: 'empty',
            type: 'storage'
          }, { transaction });

          bins.push(bin);
        }
      }
    }

    await transaction.commit();

    res.json({
      success: true,
      message: `Generated ${bins.length} bins successfully`,
      data: {
        rack,
        generated: bins.length,
        bins: bins.slice(0, 10) // Return first 10 as sample
      }
    });
  } catch (error) {
    await transaction.rollback();
    console.error('Generate bins error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

module.exports = router;