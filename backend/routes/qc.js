const express = require('express');
const router = express.Router();
const { auth } = require('../middleware/auth');
const { auditLog } = require('../middleware/audit');
const db = require('../models');
const { Op } = require('sequelize');

// Middleware kiểm tra quyền phê duyệt QC
const canApproveQC = (req, res, next) => {
  if (req.user.role !== 'admin' && req.user.role !== 'manager') {
    return res.status(403).json({
      success: false,
      error: 'Chỉ Admin hoặc Manager mới có quyền phê duyệt QC'
    });
  }
  next();
};

// ===== GET all QC checks with filters =====
router.get('/', auth, async (req, res) => {
  try {
    const { 
      page = 1, 
      limit = 20, 
      status, 
      result,
      checkType,
      startDate,
      endDate,
      pendingOnly // Filter cho những phiếu chờ duyệt
    } = req.query;

    const offset = (page - 1) * limit;

    const where = {};

    // Filter theo status
    if (status) {
      where.status = status;
    }

    // Filter chỉ lấy phiếu pending (cho Manager)
    if (pendingOnly === 'true') {
      where.status = 'pending_approval';
    }

    // Filter theo result
    if (result) {
      where.result = result;
    }

    // Filter theo checkType
    if (checkType) {
      where.checkType = checkType;
    }

    // Filter theo date range
    if (startDate && endDate) {
      where.checkDate = {
        [Op.between]: [new Date(startDate), new Date(endDate)]
      };
    }

    // Nếu là QC staff, chỉ xem được phiếu của mình
    if (req.user.role === 'qc_staff') {
      where.checkedBy = req.user.id;
    }

    const { count, rows } = await db.QualityCheck.findAndCountAll({
      where,
      include: [
        {
          model: db.Product,
          as: 'product',
          attributes: ['id', 'sku', 'name', 'unit']
        },
        {
          model: db.Batch,
          as: 'batch',
          attributes: ['id', 'batchNo', 'quantity']
        },
        {
          model: db.User,
          as: 'checker',
          attributes: ['id', 'username', 'fullName', 'role']
        },
        {
          model: db.User,
          as: 'approver',
          attributes: ['id', 'username', 'fullName', 'role'],
          required: false
        }
      ],
      order: [['checkDate', 'DESC']],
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
    console.error('Get QC checks error:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// ===== GET QC check by ID =====
router.get('/:id', auth, async (req, res) => {
  try {
    const qc = await db.QualityCheck.findByPk(req.params.id, {
      include: [
        {
          model: db.Product,
          as: 'product'
        },
        {
          model: db.Batch,
          as: 'batch'
        },
        {
          model: db.User,
          as: 'checker',
          attributes: ['id', 'username', 'fullName', 'role']
        },
        {
          model: db.User,
          as: 'approver',
          attributes: ['id', 'username', 'fullName', 'role']
        }
      ]
    });

    if (!qc) {
      return res.status(404).json({
        success: false,
        error: 'Không tìm thấy phiếu QC'
      });
    }

    // QC staff chỉ xem được phiếu của mình
    if (req.user.role === 'qc_staff' && qc.checkedBy !== req.user.id) {
      return res.status(403).json({
        success: false,
        error: 'Bạn không có quyền xem phiếu QC này'
      });
    }

    res.json({
      success: true,
      data: qc
    });
  } catch (error) {
    console.error('Get QC by ID error:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// ===== CREATE QC check =====
router.post('/', auth, auditLog, async (req, res) => {
  const transaction = await db.sequelize.transaction();

  try {
    const {
      productId,
      batchId,
      checkType,
      samplesChecked,
      defectsFound,
      result,
      checkDate,
      notes
    } = req.body;

    // Validation
    if (!productId || !checkType || !result) {
      await transaction.rollback();
      return res.status(400).json({
        success: false,
        error: 'Thiếu thông tin bắt buộc: productId, checkType, result'
      });
    }

    // Kiểm tra product tồn tại
    const product = await db.Product.findByPk(productId);
    if (!product) {
      await transaction.rollback();
      return res.status(404).json({
        success: false,
        error: 'Không tìm thấy sản phẩm'
      });
    }

    // Kiểm tra batch nếu có
    if (batchId) {
      const batch = await db.Batch.findByPk(batchId);
      if (!batch) {
        await transaction.rollback();
        return res.status(404).json({
          success: false,
          error: 'Không tìm thấy batch'
        });
      }
    }

    // Tạo QC check với status pending_approval
    const qc = await db.QualityCheck.create({
      productId,
      batchId,
      checkType,
      samplesChecked: samplesChecked || 0,
      defectsFound: defectsFound || 0,
      result,
      status: 'pending_approval', // Mặc định chờ phê duyệt
      checkDate: checkDate || new Date(),
      checkedBy: req.user.id,
      notes
    }, { transaction });

    await transaction.commit();

    // Fetch complete QC data
    const completeQC = await db.QualityCheck.findByPk(qc.id, {
      include: [
        {
          model: db.Product,
          as: 'product'
        },
        {
          model: db.Batch,
          as: 'batch'
        },
        {
          model: db.User,
          as: 'checker',
          attributes: ['id', 'username', 'fullName', 'role']
        }
      ]
    });

    res.status(201).json({
      success: true,
      message: 'Tạo phiếu QC thành công, đang chờ phê duyệt',
      data: completeQC
    });
  } catch (error) {
    await transaction.rollback();
    console.error('Create QC error:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// ===== APPROVE QC check (Manager/Admin only) =====
router.post('/:id/approve', auth, canApproveQC, auditLog, async (req, res) => {
  const transaction = await db.sequelize.transaction();

  try {
    const { approvalNotes } = req.body;

    const qc = await db.QualityCheck.findByPk(req.params.id, { transaction });

    if (!qc) {
      await transaction.rollback();
      return res.status(404).json({
        success: false,
        error: 'Không tìm thấy phiếu QC'
      });
    }

    if (qc.status !== 'pending_approval') {
      await transaction.rollback();
      return res.status(400).json({
        success: false,
        error: 'Phiếu QC này không trong trạng thái chờ phê duyệt'
      });
    }

    // Cập nhật status thành approved
    await qc.update({
      status: 'approved',
      approvedBy: req.user.id,
      approvedAt: new Date(),
      approvalNotes: approvalNotes || null
    }, { transaction });

    await transaction.commit();

    // Fetch complete QC data
    const completeQC = await db.QualityCheck.findByPk(qc.id, {
      include: [
        {
          model: db.Product,
          as: 'product'
        },
        {
          model: db.Batch,
          as: 'batch'
        },
        {
          model: db.User,
          as: 'checker',
          attributes: ['id', 'username', 'fullName', 'role']
        },
        {
          model: db.User,
          as: 'approver',
          attributes: ['id', 'username', 'fullName', 'role']
        }
      ]
    });

    res.json({
      success: true,
      message: 'Phê duyệt phiếu QC thành công',
      data: completeQC
    });
  } catch (error) {
    await transaction.rollback();
    console.error('Approve QC error:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// ===== REJECT QC check (Manager/Admin only) =====
router.post('/:id/reject', auth, canApproveQC, auditLog, async (req, res) => {
  const transaction = await db.sequelize.transaction();

  try {
    const { rejectionReason } = req.body;

    if (!rejectionReason) {
      await transaction.rollback();
      return res.status(400).json({
        success: false,
        error: 'Vui lòng cung cấp lý do từ chối'
      });
    }

    const qc = await db.QualityCheck.findByPk(req.params.id, { transaction });

    if (!qc) {
      await transaction.rollback();
      return res.status(404).json({
        success: false,
        error: 'Không tìm thấy phiếu QC'
      });
    }

    if (qc.status !== 'pending_approval') {
      await transaction.rollback();
      return res.status(400).json({
        success: false,
        error: 'Phiếu QC này không trong trạng thái chờ phê duyệt'
      });
    }

    // Cập nhật status thành rejected
    await qc.update({
      status: 'rejected',
      approvedBy: req.user.id,
      approvedAt: new Date(),
      approvalNotes: rejectionReason
    }, { transaction });

    await transaction.commit();

    // Fetch complete QC data
    const completeQC = await db.QualityCheck.findByPk(qc.id, {
      include: [
        {
          model: db.Product,
          as: 'product'
        },
        {
          model: db.Batch,
          as: 'batch'
        },
        {
          model: db.User,
          as: 'checker',
          attributes: ['id', 'username', 'fullName', 'role']
        },
        {
          model: db.User,
          as: 'approver',
          attributes: ['id', 'username', 'fullName', 'role']
        }
      ]
    });

    res.json({
      success: true,
      message: 'Đã từ chối phiếu QC',
      data: completeQC
    });
  } catch (error) {
    await transaction.rollback();
    console.error('Reject QC error:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// ===== UPDATE QC check (chỉ được sửa khi pending) =====
router.put('/:id', auth, auditLog, async (req, res) => {
  const transaction = await db.sequelize.transaction();

  try {
    const qc = await db.QualityCheck.findByPk(req.params.id, { transaction });

    if (!qc) {
      await transaction.rollback();
      return res.status(404).json({
        success: false,
        error: 'Không tìm thấy phiếu QC'
      });
    }

    // Chỉ cho phép sửa phiếu pending
    if (qc.status !== 'pending_approval') {
      await transaction.rollback();
      return res.status(400).json({
        success: false,
        error: 'Chỉ có thể sửa phiếu QC đang chờ phê duyệt'
      });
    }

    // QC staff chỉ sửa được phiếu của mình
    if (req.user.role === 'qc_staff' && qc.checkedBy !== req.user.id) {
      await transaction.rollback();
      return res.status(403).json({
        success: false,
        error: 'Bạn chỉ có thể sửa phiếu QC của chính mình'
      });
    }

    const {
      checkType,
      samplesChecked,
      defectsFound,
      result,
      checkDate,
      notes
    } = req.body;

    await qc.update({
      checkType: checkType || qc.checkType,
      samplesChecked: samplesChecked !== undefined ? samplesChecked : qc.samplesChecked,
      defectsFound: defectsFound !== undefined ? defectsFound : qc.defectsFound,
      result: result || qc.result,
      checkDate: checkDate || qc.checkDate,
      notes: notes !== undefined ? notes : qc.notes
    }, { transaction });

    await transaction.commit();

    const completeQC = await db.QualityCheck.findByPk(qc.id, {
      include: [
        {
          model: db.Product,
          as: 'product'
        },
        {
          model: db.Batch,
          as: 'batch'
        },
        {
          model: db.User,
          as: 'checker',
          attributes: ['id', 'username', 'fullName', 'role']
        }
      ]
    });

    res.json({
      success: true,
      message: 'Cập nhật phiếu QC thành công',
      data: completeQC
    });
  } catch (error) {
    await transaction.rollback();
    console.error('Update QC error:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// ===== DELETE QC check =====
router.delete('/:id', auth, auditLog, async (req, res) => {
  try {
    const qc = await db.QualityCheck.findByPk(req.params.id);

    if (!qc) {
      return res.status(404).json({
        success: false,
        error: 'Không tìm thấy phiếu QC'
      });
    }

    // Chỉ admin mới được xóa phiếu đã approved
    if (qc.status === 'approved' && req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        error: 'Chỉ Admin mới có quyền xóa phiếu QC đã phê duyệt'
      });
    }

    // QC staff chỉ xóa được phiếu pending của mình
    if (req.user.role === 'qc_staff') {
      if (qc.checkedBy !== req.user.id || qc.status !== 'pending_approval') {
        return res.status(403).json({
          success: false,
          error: 'Bạn chỉ có thể xóa phiếu QC chờ duyệt của chính mình'
        });
      }
    }

    await qc.destroy();

    res.json({
      success: true,
      message: 'Xóa phiếu QC thành công'
    });
  } catch (error) {
    console.error('Delete QC error:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// ===== GET QC statistics =====
router.get('/stats/overview', auth, async (req, res) => {
  try {
    const { startDate, endDate } = req.query;

    const where = {};
    if (startDate && endDate) {
      where.checkDate = {
        [Op.between]: [new Date(startDate), new Date(endDate)]
      };
    }

    // Nếu là QC staff, chỉ xem stats của mình
    if (req.user.role === 'qc_staff') {
      where.checkedBy = req.user.id;
    }

    const stats = {
      total: await db.QualityCheck.count({ where }),
      pending: await db.QualityCheck.count({ where: { ...where, status: 'pending_approval' } }),
      approved: await db.QualityCheck.count({ where: { ...where, status: 'approved' } }),
      rejected: await db.QualityCheck.count({ where: { ...where, status: 'rejected' } }),
      passed: await db.QualityCheck.count({ where: { ...where, result: 'pass' } }),
      failed: await db.QualityCheck.count({ where: { ...where, result: 'fail' } }),
      warning: await db.QualityCheck.count({ where: { ...where, result: 'warning' } })
    };

    // Tính pass rate (chỉ tính phiếu đã approved)
    const approvedCount = await db.QualityCheck.count({ 
      where: { ...where, status: 'approved' } 
    });
    const approvedPassCount = await db.QualityCheck.count({ 
      where: { ...where, status: 'approved', result: 'pass' } 
    });
    
    stats.passRate = approvedCount > 0 
      ? ((approvedPassCount / approvedCount) * 100).toFixed(2) + '%'
      : '0%';

    res.json({
      success: true,
      data: stats
    });
  } catch (error) {
    console.error('Get QC stats error:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

module.exports = router;