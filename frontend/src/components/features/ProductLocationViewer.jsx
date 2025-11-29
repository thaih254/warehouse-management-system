import React, { useState, useEffect } from 'react';
import { Search, MapPin, Package, AlertCircle, Warehouse, Box, Eye } from 'lucide-react';
import api from '../../services/api';

const ProductLocationViewer = ({ permissions }) => {
  const [products, setProducts] = useState([]);
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [locationDetails, setLocationDetails] = useState(null);
  const [loading, setLoading] = useState(false);
  const [loadingProducts, setLoadingProducts] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [error, setError] = useState('');

  // Load danh sách sản phẩm
  useEffect(() => {
    loadProducts();
  }, []);

  const loadProducts = async () => {
    setLoadingProducts(true);
    setError('');
    try {
      const response = await api.get('/products', {
        params: { limit: 100, includeStock: 'true' }
      });
      
      if (response.data.success) {
        setProducts(response.data.data);
      } else {
        setError('Không thể tải danh sách sản phẩm');
      }
    } catch (err) {
      console.error('Load products error:', err);
      setError('Lỗi kết nối: ' + (err.response?.data?.error || err.message));
    } finally {
      setLoadingProducts(false);
    }
  };

  const handleProductClick = async (product) => {
    setSelectedProduct(product);
    setLoading(true);
    setError('');

    try {
      const response = await api.get(`/products/${product.id}/locations`);
      
      if (response.data.success) {
        setLocationDetails(response.data.data);
      } else {
        setError(response.data.error || 'Không thể tải thông tin vị trí');
      }
    } catch (err) {
      console.error('Load location error:', err);
      setError('Lỗi kết nối: ' + (err.response?.data?.error || err.message));
    } finally {
      setLoading(false);
    }
  };

  const filteredProducts = products.filter(p => 
    p.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    p.sku.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const formatDate = (dateString) => {
    if (!dateString) return 'N/A';
    return new Date(dateString).toLocaleDateString('vi-VN');
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'active':
        return 'bg-green-100 text-green-800';
      case 'inactive':
        return 'bg-gray-100 text-gray-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  const getBinStatusColor = (status) => {
    switch (status) {
      case 'full':
        return 'bg-red-100 text-red-800';
      case 'partial':
        return 'bg-yellow-100 text-yellow-800';
      case 'empty':
        return 'bg-gray-100 text-gray-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  return (
    <div className="bg-white rounded-lg shadow-md">
      {/* Header */}
      <div className="px-6 py-4 border-b border-gray-200">
        <h2 className="text-2xl font-bold text-gray-900 flex items-center gap-3">
          <MapPin className="w-7 h-7 text-blue-600" />
          Quản Lý Vị Trí Hàng Hóa
        </h2>
        <p className="text-gray-600 mt-1">Xem vị trí lưu trữ của sản phẩm trong kho</p>
      </div>

      <div className="p-6">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Cột 1: Danh sách sản phẩm */}
          <div className="lg:col-span-1">
            <div className="bg-gray-50 rounded-lg p-4">
              <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
                <Box className="w-5 h-5 text-blue-600" />
                Danh Sách Sản Phẩm
              </h3>

              {/* Search */}
              <div className="relative mb-4">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
                <input
                  type="text"
                  placeholder="Tìm sản phẩm..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
              </div>

              {/* Loading State */}
              {loadingProducts ? (
                <div className="flex justify-center items-center py-8">
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
                </div>
              ) : (
                /* Product List */
                <div className="space-y-2 max-h-[600px] overflow-y-auto">
                  {filteredProducts.length === 0 ? (
                    <div className="text-center py-8 text-gray-500">
                      <Package className="w-12 h-12 mx-auto mb-2 text-gray-400" />
                      <p>Không tìm thấy sản phẩm</p>
                    </div>
                  ) : (
                    filteredProducts.map(product => (
                      <div
                        key={product.id}
                        onClick={() => handleProductClick(product)}
                        className={`p-4 rounded-lg border-2 cursor-pointer transition-all ${
                          selectedProduct?.id === product.id
                            ? 'border-blue-500 bg-blue-50'
                            : 'border-gray-200 hover:border-blue-300 hover:bg-white'
                        }`}
                      >
                        <div className="flex justify-between items-start mb-2">
                          <div className="flex-1">
                            <p className="font-medium text-gray-900 text-sm line-clamp-2">
                              {product.name}
                            </p>
                            <p className="text-xs text-gray-500 mt-1">SKU: {product.sku}</p>
                          </div>
                          <Eye className="w-4 h-4 text-gray-400 flex-shrink-0 ml-2" />
                        </div>
                        <div className="flex items-center gap-2 mt-2 flex-wrap">
                          <span className="text-xs bg-green-100 text-green-800 px-2 py-1 rounded font-medium">
                            {product.stock?.quantity || 0} {product.unit}
                          </span>
                          <span className={`text-xs px-2 py-1 rounded ${getStatusColor(product.status)}`}>
                            {product.status === 'active' ? 'Hoạt động' : 'Không hoạt động'}
                          </span>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Cột 2-3: Chi tiết vị trí */}
          <div className="lg:col-span-2">
            <div className="bg-gray-50 rounded-lg p-6 min-h-[600px]">
              {!selectedProduct ? (
                <div className="h-full flex items-center justify-center text-gray-400">
                  <div className="text-center">
                    <MapPin className="w-16 h-16 mx-auto mb-4 text-gray-300" />
                    <p className="text-lg text-gray-500">Chọn sản phẩm để xem vị trí trong kho</p>
                  </div>
                </div>
              ) : loading ? (
                <div className="h-full flex items-center justify-center">
                  <div className="text-center">
                    <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
                    <p className="text-gray-600">Đang tải thông tin vị trí...</p>
                  </div>
                </div>
              ) : error ? (
                <div className="bg-red-50 border border-red-200 rounded-lg p-4 flex items-start gap-3">
                  <AlertCircle className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold text-red-900">Lỗi</p>
                    <p className="text-red-700 text-sm mt-1">{error}</p>
                  </div>
                </div>
              ) : locationDetails ? (
                <div className="space-y-6">
                  {/* Header */}
                  <div>
                    <h3 className="text-xl font-bold text-gray-900">
                      {locationDetails.product.name}
                    </h3>
                    <p className="text-gray-500 mt-1">SKU: {locationDetails.product.sku}</p>
                  </div>

                  {/* Summary Cards */}
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    <div className="bg-blue-50 rounded-lg p-4 border border-blue-100">
                      <p className="text-blue-600 text-sm font-medium">Tổng Số Lô</p>
                      <p className="text-2xl font-bold text-blue-900 mt-1">
                        {locationDetails.summary.totalBatches}
                      </p>
                    </div>
                    <div className="bg-green-50 rounded-lg p-4 border border-green-100">
                      <p className="text-green-600 text-sm font-medium">Tổng Số Lượng</p>
                      <p className="text-2xl font-bold text-green-900 mt-1">
                        {locationDetails.summary.totalQuantity.toLocaleString()}
                      </p>
                    </div>
                    <div className="bg-purple-50 rounded-lg p-4 border border-purple-100">
                      <p className="text-purple-600 text-sm font-medium">Số Vị Trí</p>
                      <p className="text-2xl font-bold text-purple-900 mt-1">
                        {locationDetails.summary.locations}
                      </p>
                    </div>
                    <div className="bg-orange-50 rounded-lg p-4 border border-orange-100">
                      <p className="text-orange-600 text-sm font-medium">Kho Lưu Trữ</p>
                      <p className="text-2xl font-bold text-orange-900 mt-1">
                        {locationDetails.summary.warehouses?.length || 0}
                      </p>
                    </div>
                  </div>

                  {/* Location Details */}
                  <div>
                    <h4 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
                      <MapPin className="w-5 h-5 text-blue-600" />
                      Chi Tiết Vị Trí
                    </h4>

                    {locationDetails.locations.length === 0 ? (
                      <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-6 text-center">
                        <Package className="w-12 h-12 text-yellow-600 mx-auto mb-2" />
                        <p className="text-yellow-800 font-medium">Chưa có vị trí lưu trữ</p>
                        <p className="text-yellow-700 text-sm mt-1">Sản phẩm chưa được phân bổ vào kho</p>
                      </div>
                    ) : (
                      <div className="space-y-4">
                        {locationDetails.locations.map((loc, index) => (
                          <div key={index} className="bg-white border border-gray-200 rounded-lg p-5 hover:shadow-md transition-shadow">
                            {/* Batch Info */}
                            <div className="flex justify-between items-start mb-4">
                              <div>
                                <p className="font-semibold text-gray-900">
                                  Lô: {loc.batchNo}
                                </p>
                                <p className="text-sm text-gray-600 mt-1">
                                  Số lượng: <span className="font-medium text-gray-900">{loc.quantity.toLocaleString()} {locationDetails.product.unit}</span>
                                </p>
                              </div>
                              {loc.location && (
                                <span className={`px-3 py-1 rounded-full text-xs font-medium ${getBinStatusColor(loc.location.binStatus)}`}>
                                  {loc.location.binStatus === 'full' ? 'Đầy' : 
                                   loc.location.binStatus === 'partial' ? 'Một phần' : 
                                   loc.location.binStatus === 'empty' ? 'Trống' : 'N/A'}
                                </span>
                              )}
                            </div>

                            {/* Dates */}
                            <div className="grid grid-cols-2 gap-4 mb-4 text-sm">
                              <div>
                                <p className="text-gray-500">Ngày sản xuất</p>
                                <p className="font-medium text-gray-900">{formatDate(loc.manufactureDate)}</p>
                              </div>
                              <div>
                                <p className="text-gray-500">Hạn sử dụng</p>
                                <p className="font-medium text-gray-900">{formatDate(loc.expiryDate)}</p>
                              </div>
                            </div>

                            {/* Location Path */}
                            {loc.location ? (
                              <div className="bg-blue-50 rounded-lg p-4 border border-blue-100">
                                <div className="flex items-start gap-3">
                                  <Warehouse className="w-5 h-5 text-blue-600 flex-shrink-0 mt-0.5" />
                                  <div className="flex-1">
                                    <p className="text-xs text-gray-600 mb-2 font-medium">Đường dẫn vị trí:</p>
                                    <p className="font-mono text-sm text-blue-900 break-all font-medium">
                                      {loc.location.fullPath}
                                    </p>
                                    <div className="grid grid-cols-2 md:grid-cols-3 gap-3 mt-3 text-xs">
                                      <div>
                                        <p className="text-gray-500">Kho</p>
                                        <p className="font-medium text-gray-900">{loc.location.warehouseName}</p>
                                      </div>
                                      <div>
                                        <p className="text-gray-500">Khu vực</p>
                                        <p className="font-medium text-gray-900">{loc.location.zone}</p>
                                      </div>
                                      <div>
                                        <p className="text-gray-500">Dãy</p>
                                        <p className="font-medium text-gray-900">{loc.location.aisle}</p>
                                      </div>
                                      <div>
                                        <p className="text-gray-500">Kệ</p>
                                        <p className="font-medium text-gray-900">{loc.location.rack}</p>
                                      </div>
                                      <div>
                                        <p className="text-gray-500">Vị trí</p>
                                        <p className="font-medium text-gray-900">{loc.location.bin}</p>
                                      </div>
                                    </div>
                                  </div>
                                </div>
                              </div>
                            ) : (
                              <div className="bg-yellow-50 rounded-lg p-4 border border-yellow-200 text-sm text-yellow-800">
                                <AlertCircle className="w-4 h-4 inline mr-2" />
                                Chưa gán vị trí lưu trữ
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              ) : null}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ProductLocationViewer;