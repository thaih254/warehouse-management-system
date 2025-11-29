// backend/routes/bins.js
const express = require('express');
const router = express.Router();
const db = require('../models');
const { Op } = require('sequelize');
const { auth, authorize, isManager, canManageStock } = require('../middleware/auth');

// ============================================
// PHÂN QUYỀN:
// - Admin & Manager: Toàn quyền
// - warehouse_staff: Xem và quản lý bins
// - qc_staff, inventory_staff: Chỉ xem
// ============================================

// ===== Get all bins with filters =====
router.get('/', auth, authorize('admin', 'manager', 'warehouse_staff', 'qc_staff', 'inventory_staff'), async (req, res) => {
  try {
    const {
      page = 1,
      limit = 50,
      rackId,
      status,
      type,
      productId,
      search
    } = req.query;

    const offset = (page - 1) * limit;
    const where = {};

    if (rackId) where.rackId = rackId;
    if (status) where.status = status;
    if (type) where.type = type;
    if (productId) where.productId = productId;
    if (search) {
      where.code = { [Op.iLike]: `%${search}%` };
    }

    const { count, rows } = await db.Bin.findAndCountAll({
      where,
      include: [
        {
          model: db.Rack,
          as: 'rack',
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
          }]
        },
        {
          model: db.Product,
          as: 'product',
          attributes: ['id', 'sku', 'name', 'unit']
        },
        {
          model: db.BinStock,
          as: 'stocks',
          include: [{
            model: db.Product,
            as: 'product',
            attributes: ['id', 'sku', 'name', 'unit']
          }]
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
    console.error('Get bins error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// ===== Get bin by ID =====
router.get('/:id', auth, authorize('admin', 'manager', 'warehouse_staff', 'qc_staff', 'inventory_staff'), async (req, res) => {
  try {
    const bin = await db.Bin.findByPk(req.params.id, {
      include: [
        {
          model: db.Rack,
          as: 'rack',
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
          }]
        },
        {
          model: db.Product,
          as: 'product'
        },
        {
          model: db.BinStock,
          as: 'stocks',
          include: [{
            model: db.Product,
            as: 'product'
          }]
        }
      ]
    });

    if (!bin) {
      return res.status(404).json({ success: false, error: 'Bin not found' });
    }

    res.json({ success: true, data: bin });
  } catch (error) {
    console.error('Get bin error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// ===== Create bin =====
router.post('/', auth, isManager, async (req, res) => {
  const transaction = await db.sequelize.transaction();

  try {
    const {
      rackId,
      code,
      level,
      position,
      barcode,
      capacity,
      maxWeight,
      width,
      height,
      depth,
      productId,
      status,
      type,
      notes
    } = req.body;

    if (!rackId || !code || !level || !position) {
      await transaction.rollback();
      return res.status(400).json({
        success: false,
        error: 'Missing required fields: rackId, code, level, position'
      });
    }

    // Check if bin code already exists
    const existing = await db.Bin.findOne({ where: { code } });
    if (existing) {
      await transaction.rollback();
      return res.status(400).json({
        success: false,
        error: 'Bin code already exists'
      });
    }

    const bin = await db.Bin.create({
      rackId,
      code,
      level,
      position,
      barcode,
      capacity,
      maxWeight,
      width,
      height,
      depth,
      productId,
      status: status || 'empty',
      type: type || 'storage',
      notes
    }, { transaction });

    await transaction.commit();

    const completeBin = await db.Bin.findByPk(bin.id, {
      include: [
        { model: db.Rack, as: 'rack' },
        { model: db.Product, as: 'product' }
      ]
    });

    res.status(201).json({
      success: true,
      message: 'Bin created successfully',
      data: completeBin
    });
  } catch (error) {
    await transaction.rollback();
    console.error('Create bin error:', error);
    res.status(400).json({ success: false, error: error.message });
  }
});

// ===== Update bin =====
router.put('/:id', auth, isManager, async (req, res) => {
  try {
    const bin = await db.Bin.findByPk(req.params.id);

    if (!bin) {
      return res.status(404).json({ success: false, error: 'Bin not found' });
    }

    const {
      code,
      level,
      position,
      barcode,
      capacity,
      maxWeight,
      width,
      height,
      depth,
      productId,
      status,
      type,
      notes
    } = req.body;

    // Check if new code already exists (if changing code)
    if (code && code !== bin.code) {
      const existing = await db.Bin.findOne({ where: { code } });
      if (existing) {
        return res.status(400).json({
          success: false,
          error: 'Bin code already exists'
        });
      }
    }

    await bin.update({
      code: code || bin.code,
      level: level || bin.level,
      position: position || bin.position,
      barcode: barcode !== undefined ? barcode : bin.barcode,
      capacity: capacity !== undefined ? capacity : bin.capacity,
      maxWeight: maxWeight !== undefined ? maxWeight : bin.maxWeight,
      width: width !== undefined ? width : bin.width,
      height: height !== undefined ? height : bin.height,
      depth: depth !== undefined ? depth : bin.depth,
      productId: productId !== undefined ? productId : bin.productId,
      status: status || bin.status,
      type: type || bin.type,
      notes: notes !== undefined ? notes : bin.notes
    });

    const updatedBin = await db.Bin.findByPk(bin.id, {
      include: [
        { model: db.Rack, as: 'rack' },
        { model: db.Product, as: 'product' }
      ]
    });

    res.json({
      success: true,
      message: 'Bin updated successfully',
      data: updatedBin
    });
  } catch (error) {
    console.error('Update bin error:', error);
    res.status(400).json({ success: false, error: error.message });
  }
});

// ===== Delete bin =====
router.delete('/:id', auth, isManager, async (req, res) => {
  const transaction = await db.sequelize.transaction();

  try {
    const bin = await db.Bin.findByPk(req.params.id);

    if (!bin) {
      await transaction.rollback();
      return res.status(404).json({ success: false, error: 'Bin not found' });
    }

    // Check if bin has stock
    const stockCount = await db.BinStock.count({ where: { binId: bin.id } });
    if (stockCount > 0) {
      await transaction.rollback();
      return res.status(400).json({
        success: false,
        error: 'Cannot delete bin with existing stock. Remove stock first.'
      });
    }

    await bin.destroy({ transaction });
    await transaction.commit();

    res.json({
      success: true,
      message: 'Bin deleted successfully'
    });
  } catch (error) {
    await transaction.rollback();
    console.error('Delete bin error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// ============================================
// GÁN SẢN PHẨM VÀO BIN
// ============================================

// ===== Assign product to bin (Gán sản phẩm vào vị trí) =====
router.post('/:id/assign-product', auth, canManageStock, async (req, res) => {
  const transaction = await db.sequelize.transaction();

  try {
    const { productId, batchNo, quantity, expiryDate, notes } = req.body;

    if (!productId || !quantity || quantity <= 0) {
      await transaction.rollback();
      return res.status(400).json({
        success: false,
        error: 'Missing required fields: productId, quantity'
      });
    }

    const bin = await db.Bin.findByPk(req.params.id, { transaction });
    if (!bin) {
      await transaction.rollback();
      return res.status(404).json({ success: false, error: 'Bin not found' });
    }

    const product = await db.Product.findByPk(productId, { transaction });
    if (!product) {
      await transaction.rollback();
      return res.status(404).json({ success: false, error: 'Product not found' });
    }

    // Check if batch is required
    if (product.manageBatch && !batchNo) {
      await transaction.rollback();
      return res.status(400).json({
        success: false,
        error: 'Batch number is required for this product'
      });
    }

    // Check existing binStock
    const existingStock = await db.BinStock.findOne({
      where: {
        binId: bin.id,
        productId,
        batchNo: batchNo || null
      },
      transaction
    });

    if (existingStock) {
      // Update existing stock
      await existingStock.increment('quantity', {
        by: parseFloat(quantity),
        transaction
      });
    } else {
      // Create new binStock
      await db.BinStock.create({
        binId: bin.id,
        productId,
        batchNo,
        quantity: parseFloat(quantity),
        expiryDate,
        notes
      }, { transaction });
    }

    // Update bin status and currentQty
    const totalQty = await db.BinStock.sum('quantity', {
      where: { binId: bin.id },
      transaction
    });

    let newStatus = 'empty';
    if (totalQty > 0) {
      newStatus = bin.capacity && totalQty >= bin.capacity ? 'full' : 'partial';
    }

    await bin.update({
      currentQty: totalQty || 0,
      status: newStatus,
      productId: existingStock ? bin.productId : productId // Set productId if first time
    }, { transaction });

    await transaction.commit();

    // Get updated bin with stocks
    const updatedBin = await db.Bin.findByPk(bin.id, {
      include: [
        { model: db.Product, as: 'product' },
        {
          model: db.BinStock,
          as: 'stocks',
          include: [{ model: db.Product, as: 'product' }]
        }
      ]
    });

    res.json({
      success: true,
      message: 'Product assigned to bin successfully',
      data: updatedBin
    });
  } catch (error) {
    await transaction.rollback();
    console.error('Assign product to bin error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// ===== Remove product from bin =====
router.post('/:id/remove-product', auth, canManageStock, async (req, res) => {
  const transaction = await db.sequelize.transaction();

  try {
    const { productId, batchNo, quantity } = req.body;

    if (!productId || !quantity || quantity <= 0) {
      await transaction.rollback();
      return res.status(400).json({
        success: false,
        error: 'Missing required fields: productId, quantity'
      });
    }

    const bin = await db.Bin.findByPk(req.params.id, { transaction });
    if (!bin) {
      await transaction.rollback();
      return res.status(404).json({ success: false, error: 'Bin not found' });
    }

    const binStock = await db.BinStock.findOne({
      where: {
        binId: bin.id,
        productId,
        batchNo: batchNo || null
      },
      transaction
    });

    if (!binStock) {
      await transaction.rollback();
      return res.status(404).json({
        success: false,
        error: 'Product not found in this bin'
      });
    }

    if (parseFloat(binStock.quantity) < parseFloat(quantity)) {
      await transaction.rollback();
      return res.status(400).json({
        success: false,
        error: `Insufficient quantity. Available: ${binStock.quantity}`
      });
    }

    // Decrease quantity
    const newQty = parseFloat(binStock.quantity) - parseFloat(quantity);

    if (newQty <= 0) {
      // Remove binStock if quantity becomes 0
      await binStock.destroy({ transaction });
    } else {
      await binStock.update({ quantity: newQty }, { transaction });
    }

    // Update bin status and currentQty
    const totalQty = await db.BinStock.sum('quantity', {
      where: { binId: bin.id },
      transaction
    });

    let newStatus = 'empty';
    if (totalQty > 0) {
      newStatus = bin.capacity && totalQty >= bin.capacity ? 'full' : 'partial';
    }

    await bin.update({
      currentQty: totalQty || 0,
      status: newStatus,
      productId: totalQty > 0 ? bin.productId : null
    }, { transaction });

    await transaction.commit();

    const updatedBin = await db.Bin.findByPk(bin.id, {
      include: [
        { model: db.Product, as: 'product' },
        {
          model: db.BinStock,
          as: 'stocks',
          include: [{ model: db.Product, as: 'product' }]
        }
      ]
    });

    res.json({
      success: true,
      message: 'Product removed from bin successfully',
      data: updatedBin
    });
  } catch (error) {
    await transaction.rollback();
    console.error('Remove product from bin error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// ===== Get empty bins (Tìm vị trí trống) =====
router.get('/empty/search', auth, authorize('admin', 'manager', 'warehouse_staff'), async (req, res) => {
  try {
    const { warehouseId, zoneId, type = 'storage', limit = 20 } = req.query;

    const where = { status: 'empty' };
    if (type) where.type = type;

    const include = [{
      model: db.Rack,
      as: 'rack',
      include: [{
        model: db.Aisle,
        as: 'aisle',
        include: [{
          model: db.Zone,
          as: 'zone',
          where: zoneId ? { id: zoneId } : {},
          include: [{
            model: db.Warehouse,
            as: 'warehouse',
            where: warehouseId ? { id: warehouseId } : {}
          }]
        }]
      }]
    }];

    const emptyBins = await db.Bin.findAll({
      where,
      include,
      limit: parseInt(limit),
      order: [['code', 'ASC']]
    });

    res.json({
      success: true,
      data: emptyBins
    });
  } catch (error) {
    console.error('Get empty bins error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

module.exports = router;