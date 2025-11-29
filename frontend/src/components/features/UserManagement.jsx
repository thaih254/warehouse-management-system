import React, { useState, useEffect } from 'react';
import { Users, Shield, Edit2, Trash2, Plus, Search, AlertCircle, CheckCircle, X } from 'lucide-react';
import api from '../../services/api';

const UserManagement = ({ permissions }) => {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [modalMode, setModalMode] = useState('create');
  const [selectedUser, setSelectedUser] = useState(null);
  const [toast, setToast] = useState(null);

  const [formData, setFormData] = useState({
    username: '',
    password: '',
    role: 'staff',
    fullName: '',
    email: '',
    phone: ''
  });

  // Role definitions với quyền hạn chi tiết
  const ROLE_DEFINITIONS = {
    admin: {
      label: 'Quản Trị Viên',
      description: 'Toàn quyền: quản lý hệ thống, phân quyền người dùng',
      color: 'bg-red-100 text-red-800',
      icon: '👑',
      permissions: ['Tất cả quyền', 'Quản lý user', 'Phê duyệt QC', 'Xóa dữ liệu']
    },
    manager: {
      label: 'Quản Lý',
      description: 'Phê duyệt QC, quản lý kho, nhập xuất, kiểm kê',
      color: 'bg-purple-100 text-purple-800',
      icon: '👔',
      permissions: ['Phê duyệt QC', 'Quản lý kho', 'Nhập/Xuất kho', 'Kiểm kê', 'Báo cáo']
    },
    warehouse_staff: {
      label: 'Nhân Viên Kho',
      description: 'Nhập kho, xuất kho, putaway, kiểm kê',
      color: 'bg-blue-100 text-blue-800',
      icon: '📦',
      permissions: ['Nhập kho', 'Xuất kho', 'Putaway', 'Kiểm kê', 'Xem hàng hóa']
    },
    qc_staff: {
      label: 'Nhân Viên QC',
      description: 'Kiểm tra chất lượng hàng (chờ manager phê duyệt)',
      color: 'bg-green-100 text-green-800',
      icon: '✓',
      permissions: ['Tạo phiếu QC', 'Kiểm tra chất lượng', 'Xem hàng hóa', 'Xem báo cáo']
    },
    staff: {
      label: 'Nhân Viên',
      description: 'Xem thông tin cơ bản, không có quyền chỉnh sửa',
      color: 'bg-gray-100 text-gray-800',
      icon: '👤',
      permissions: ['Xem Dashboard', 'Xem hàng hóa', 'Xem báo cáo']
    }
  };

  useEffect(() => {
    loadUsers();
  }, []);

  const loadUsers = async () => {
    setLoading(true);
    try {
      const response = await api.get('/users');
      if (response.data.success) {
        setUsers(response.data.data);
      } else {
        showToast('Không thể tải danh sách người dùng', 'error');
      }
    } catch (error) {
      console.error('Load users error:', error);
      showToast('Lỗi: ' + (error.response?.data?.error || error.message), 'error');
    } finally {
      setLoading(false);
    }
  };

  const showToast = (message, type = 'info') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3000);
  };

  const handleOpenModal = (mode, user = null) => {
    setModalMode(mode);
    setSelectedUser(user);
    
    if (mode === 'edit' && user) {
      setFormData({
        username: user.username,
        password: '',
        role: user.role,
        fullName: user.fullName || '',
        email: user.email || '',
        phone: user.phone || ''
      });
    } else {
      setFormData({
        username: '',
        password: '',
        role: 'staff',
        fullName: '',
        email: '',
        phone: ''
      });
    }
    
    setShowModal(true);
  };

  const handleCloseModal = () => {
    setShowModal(false);
    setSelectedUser(null);
    setFormData({
      username: '',
      password: '',
      role: 'staff',
      fullName: '',
      email: '',
      phone: ''
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!formData.username) {
      showToast('Vui lòng nhập tên đăng nhập', 'error');
      return;
    }

    if (modalMode === 'create' && !formData.password) {
      showToast('Vui lòng nhập mật khẩu', 'error');
      return;
    }

    if (modalMode === 'create' && formData.password.length < 6) {
      showToast('Mật khẩu phải có ít nhất 6 ký tự', 'error');
      return;
    }

    setLoading(true);
    try {
      let response;
      
      if (modalMode === 'create') {
        response = await api.post('/users', formData);
      } else {
        const updateData = { ...formData };
        if (!updateData.password) {
          delete updateData.password;
        }
        response = await api.put(`/users/${selectedUser.id}`, updateData);
      }

      if (response.data.success) {
        showToast(
          modalMode === 'create' ? 'Tạo người dùng thành công' : 'Cập nhật thành công',
          'success'
        );
        handleCloseModal();
        loadUsers();
      } else {
        showToast(response.data.error || 'Có lỗi xảy ra', 'error');
      }
    } catch (error) {
      console.error('Submit user error:', error);
      showToast('Lỗi: ' + (error.response?.data?.error || error.message), 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (user) => {
    if (!window.confirm(`Bạn có chắc muốn xóa người dùng "${user.username}"?`)) {
      return;
    }

    setLoading(true);
    try {
      const response = await api.delete(`/users/${user.id}`);
      
      if (response.data.success) {
        showToast('Xóa người dùng thành công', 'success');
        loadUsers();
      } else {
        showToast(response.data.error || 'Không thể xóa người dùng', 'error');
      }
    } catch (error) {
      console.error('Delete user error:', error);
      showToast('Lỗi: ' + (error.response?.data?.error || error.message), 'error');
    } finally {
      setLoading(false);
    }
  };

  const filteredUsers = users.filter(user =>
    user.username.toLowerCase().includes(searchTerm.toLowerCase()) ||
    (user.fullName && user.fullName.toLowerCase().includes(searchTerm.toLowerCase()))
  );

  const canManageUsers = permissions?.canAccessAll || permissions?.role === 'admin';

  if (!canManageUsers) {
    return (
      <div className="bg-white rounded-lg shadow-md p-6">
        <div className="text-center py-12">
          <Shield className="w-16 h-16 text-red-500 mx-auto mb-4" />
          <h3 className="text-xl font-bold text-gray-900 mb-2">Không Có Quyền Truy Cập</h3>
          <p className="text-gray-600">Chỉ Admin mới có quyền quản lý người dùng</p>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-lg shadow-md">
      {toast && (
        <div className="fixed top-4 right-4 z-50 animate-slide-in">
          <div className={`px-6 py-4 rounded-lg shadow-2xl flex items-center gap-3 min-w-[300px] ${
            toast.type === 'success' ? 'bg-green-500' :
            toast.type === 'error' ? 'bg-red-500' : 'bg-blue-500'
          } text-white`}>
            {toast.type === 'success' ? <CheckCircle className="w-5 h-5" /> : <AlertCircle className="w-5 h-5" />}
            <span className="flex-1 font-medium">{toast.message}</span>
            <button onClick={() => setToast(null)} className="text-white hover:text-gray-200">
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>
      )}

      <div className="px-6 py-4 border-b border-gray-200">
        <div className="flex justify-between items-center">
          <div>
            <h2 className="text-2xl font-bold text-gray-900 flex items-center gap-3">
              <Users className="w-7 h-7 text-blue-600" />
              Quản Lý Người Dùng & Phân Quyền
            </h2>
            <p className="text-gray-600 mt-1">Quản lý tài khoản và phân quyền theo vai trò</p>
          </div>
          <button
            onClick={() => handleOpenModal('create')}
            className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 flex items-center gap-2 transition-colors"
          >
            <Plus className="w-5 h-5" />
            Thêm Người Dùng
          </button>
        </div>
      </div>

      <div className="px-6 py-4 border-b border-gray-200">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
          <input
            type="text"
            placeholder="Tìm kiếm theo tên đăng nhập hoặc họ tên..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
          />
        </div>
      </div>

      <div className="p-6">
        {loading && users.length === 0 ? (
          <div className="flex justify-center items-center py-12">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
          </div>
        ) : filteredUsers.length === 0 ? (
          <div className="text-center py-12">
            <Users className="w-16 h-16 text-gray-300 mx-auto mb-4" />
            <p className="text-gray-500">Không tìm thấy người dùng</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50 border-b border-gray-200">
                <tr>
                  <th className="px-4 py-3 text-left text-sm font-semibold text-gray-700">Người Dùng</th>
                  <th className="px-4 py-3 text-left text-sm font-semibold text-gray-700">Vai Trò & Quyền Hạn</th>
                  <th className="px-4 py-3 text-left text-sm font-semibold text-gray-700">Thông Tin Liên Hệ</th>
                  <th className="px-4 py-3 text-center text-sm font-semibold text-gray-700">Thao Tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {filteredUsers.map((user) => {
                  const roleInfo = ROLE_DEFINITIONS[user.role] || ROLE_DEFINITIONS.staff;
                  
                  return (
                    <tr key={user.id} className="hover:bg-gray-50 transition-colors">
                      <td className="px-4 py-4">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 bg-gradient-to-br from-blue-500 to-blue-600 rounded-full flex items-center justify-center shadow-md">
                            <span className="text-lg font-bold text-white">
                              {user.username.charAt(0).toUpperCase()}
                            </span>
                          </div>
                          <div>
                            <p className="font-semibold text-gray-900">{user.username}</p>
                            <p className="text-sm text-gray-500">{user.fullName || 'Chưa có tên'}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-4">
                        <div>
                          <span className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-sm font-medium ${roleInfo.color} mb-2`}>
                            <span>{roleInfo.icon}</span>
                            <span>{roleInfo.label}</span>
                          </span>
                          <p className="text-xs text-gray-600 mb-2">{roleInfo.description}</p>
                          <div className="flex flex-wrap gap-1">
                            {roleInfo.permissions.slice(0, 3).map((perm, idx) => (
                              <span key={idx} className="text-xs bg-gray-100 text-gray-600 px-2 py-1 rounded">
                                {perm}
                              </span>
                            ))}
                            {roleInfo.permissions.length > 3 && (
                              <span className="text-xs bg-gray-100 text-gray-600 px-2 py-1 rounded">
                                +{roleInfo.permissions.length - 3}
                              </span>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-4">
                        <div className="text-sm">
                          <p className="text-gray-700">
                            📧 {user.email || <span className="text-gray-400">Chưa có email</span>}
                          </p>
                          <p className="text-gray-700 mt-1">
                            📱 {user.phone || <span className="text-gray-400">Chưa có SĐT</span>}
                          </p>
                        </div>
                      </td>
                      <td className="px-4 py-4">
                        <div className="flex items-center justify-center gap-2">
                          <button
                            onClick={() => handleOpenModal('edit', user)}
                            className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                            title="Chỉnh sửa"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleDelete(user)}
                            className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                            title="Xóa"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {showModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
            <div className="px-6 py-4 border-b border-gray-200">
              <h3 className="text-xl font-bold text-gray-900">
                {modalMode === 'create' ? 'Thêm Người Dùng Mới' : 'Chỉnh Sửa Người Dùng'}
              </h3>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Tên Đăng Nhập *
                  </label>
                  <input
                    type="text"
                    value={formData.username}
                    onChange={(e) => setFormData({ ...formData, username: e.target.value })}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    disabled={modalMode === 'edit'}
                    required
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Họ Tên
                  </label>
                  <input
                    type="text"
                    value={formData.fullName}
                    onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Mật Khẩu {modalMode === 'create' ? '*' : '(để trống nếu không đổi)'}
                </label>
                <input
                  type="password"
                  value={formData.password}
                  onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  required={modalMode === 'create'}
                  placeholder={modalMode === 'edit' ? 'Nhập mật khẩu mới nếu muốn đổi' : ''}
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Vai Trò *
                </label>
                <div className="space-y-2">
                  {Object.entries(ROLE_DEFINITIONS).map(([key, value]) => (
                    <label
                      key={key}
                      className={`flex items-start p-3 border-2 rounded-lg cursor-pointer transition-all ${
                        formData.role === key
                          ? 'border-blue-500 bg-blue-50'
                          : 'border-gray-200 hover:border-blue-300'
                      }`}
                    >
                      <input
                        type="radio"
                        name="role"
                        value={key}
                        checked={formData.role === key}
                        onChange={(e) => setFormData({ ...formData, role: e.target.value })}
                        className="mt-1 mr-3"
                      />
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-1">
                          <span className="text-lg">{value.icon}</span>
                          <span className="font-semibold text-gray-900">{value.label}</span>
                        </div>
                        <p className="text-sm text-gray-600 mb-2">{value.description}</p>
                        <div className="flex flex-wrap gap-1">
                          {value.permissions.map((perm, idx) => (
                            <span key={idx} className="text-xs bg-gray-100 text-gray-600 px-2 py-1 rounded">
                              {perm}
                            </span>
                          ))}
                        </div>
                      </div>
                    </label>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Email
                  </label>
                  <input
                    type="email"
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Số Điện Thoại
                  </label>
                  <input
                    type="tel"
                    value={formData.phone}
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  />
                </div>
              </div>

              <div className="flex gap-3 pt-4">
                <button
                  type="button"
                  onClick={handleCloseModal}
                  className="flex-1 px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                >
                  {loading ? 'Đang xử lý...' : modalMode === 'create' ? 'Tạo Mới' : 'Cập Nhật'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default UserManagement;