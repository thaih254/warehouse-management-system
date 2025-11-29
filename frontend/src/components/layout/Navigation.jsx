import React from 'react';
import { 
  LayoutDashboard, 
  Warehouse,
  Shield,
  Package, 
  TrendingDown, 
  TrendingUp, 
  ClipboardList, 
  FileText,
  MapPin,
  Users,
  Lock
} from 'lucide-react';

const Navigation = ({ activeTab, onTabChange, permissions }) => {
  const menuItems = [
    { id: 'dashboard', label: 'Tổng quan', icon: LayoutDashboard },
    { id: 'warehouse', label: 'Quản lý kho', icon: Warehouse },
    { id: 'qc', label: 'Kiểm tra QC', icon: Shield },
    { id: 'products', label: 'Hàng hóa', icon: Package },
    { id: 'inbound', label: 'Nhập kho', icon: TrendingDown },
    { id: 'outbound', label: 'Xuất kho', icon: TrendingUp },
    { id: 'inventory', label: 'Kiểm kê', icon: ClipboardList },
    { id: 'report', label: 'Báo cáo', icon: FileText },
    { id: 'locations', label: 'Vị trí hàng hóa', icon: MapPin },
    { id: 'users', label: 'Quản lý người dùng', icon: Users, adminOnly: true }
  ];

  // Lọc menu items theo quyền
  const allowedItems = menuItems.filter(item => {
    // Nếu là menu chỉ dành cho admin
    if (item.adminOnly) {
      return permissions?.role === 'admin';
    }
    return permissions?.tabs?.includes(item.id);
  });

  // Các items không có quyền (để hiển thị bị khóa)
  const restrictedItems = menuItems.filter(item => {
    // Không hiển thị menu admin trong phần bị khóa nếu không phải admin
    if (item.adminOnly && permissions?.role !== 'admin') {
      return false;
    }
    return !permissions?.tabs?.includes(item.id);
  });

  // Hiển thị role name
  const getRoleName = () => {
    const roleNames = {
      admin: 'Quản Trị Viên',
      manager: 'Quản Lý',
      warehouse_staff: 'NV Kho',
      qc_staff: 'NV QC',
      staff: 'Nhân Viên'
    };
    return roleNames[permissions?.role] || 'User';
  };

  return (
    <div className="w-64 bg-gradient-to-b from-green-600 to-green-700 text-white flex flex-col shadow-xl">
      {/* Logo */}
      <div className="p-6 bg-green-800 border-b border-green-500">
        <h1 className="text-xl font-bold">Quản Lý Kho</h1>
        <p className="text-xs text-green-200 mt-1">Warehouse Management</p>
      </div>

      {/* Menu Items - Có quyền truy cập */}
      <nav className="flex-1 py-4 overflow-y-auto">
        {allowedItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          
          return (
            <button
              key={item.id}
              onClick={() => onTabChange(item.id)}
              className={`
                w-full flex items-center px-6 py-3 text-left transition-all duration-200
                ${isActive 
                  ? 'bg-white text-green-700 font-semibold shadow-lg border-r-4 border-green-600' 
                  : 'text-white hover:bg-green-500 hover:pl-8'
                }
              `}
            >
              <Icon size={20} className="mr-3" />
              <span>{item.label}</span>
              {item.adminOnly && (
                <span className="ml-auto text-xs bg-green-500 px-2 py-1 rounded">
                  Admin
                </span>
              )}
            </button>
          );
        })}

        {/* Menu Items - Không có quyền (hiển thị bị khóa) */}
        {restrictedItems.length > 0 && (
          <>
            <div className="px-6 py-2 mt-4 text-xs text-green-300 font-semibold uppercase">
              Bị khóa
            </div>
            {restrictedItems.map((item) => {
              const Icon = item.icon;
              
              return (
                <div
                  key={item.id}
                  className="w-full flex items-center px-6 py-3 text-green-300 opacity-50 cursor-not-allowed"
                  title="Bạn không có quyền truy cập chức năng này"
                >
                  <Icon size={20} className="mr-3" />
                  <span>{item.label}</span>
                  <Lock size={14} className="ml-auto" />
                </div>
              );
            })}
          </>
        )}
      </nav>

      {/* Footer */}
      <div className="p-4 bg-green-800 border-t border-green-500 text-xs text-green-200">
        <p>© 2024 WMS System</p>
        <p>Version 1.0.0</p>
        {permissions && (
          <div className="mt-2 p-2 bg-green-700 rounded">
            <p className="text-green-100 font-semibold flex items-center gap-2">
              <Shield size={14} />
              {getRoleName()}
            </p>
            <p className="text-green-200 text-xs mt-1">
              {permissions.canApproveQC && '✓ Phê duyệt QC '}
              {permissions.canManageUsers && '✓ Quản lý user'}
            </p>
          </div>
        )}
      </div>
    </div>
  );
};

export default Navigation;