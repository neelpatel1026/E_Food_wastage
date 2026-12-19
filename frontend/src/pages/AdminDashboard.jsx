import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import { serverUrl } from "../App.jsx";
import { useDispatch, useSelector } from "react-redux";
import { setUserData } from "../redux/userSlice.js";
import { ClipLoader } from "react-spinners";
import {
  MdDashboard,
  MdPeople,
  MdStorefront,
  MdDeliveryDining,
  MdShoppingCart,
  MdOutlinePayments,
  MdAnalytics,
  MdAccountCircle,
  MdSettings,
  MdLogout,
  MdOutlineSearch,
  MdRefresh,
  MdHistory,
  MdMenu,
  MdClose,
  MdNotifications,
  MdFastfood,
  MdSupportAgent,
  MdLocalOffer,
  MdRateReview,
  MdAccountBalanceWallet,
  MdVolunteerActivism,
} from "react-icons/md";
import OverviewTab from "../components/admin/OverviewTab.jsx";
import OrdersTab from "../components/admin/OrdersTab.jsx";
import FoodRescueTab from "../components/admin/FoodRescueTab.jsx";
import AnalyticsTab from "../components/admin/AnalyticsTab.jsx";
import FleetTab from "../components/admin/FleetTab.jsx";
import ComplaintsTab from "../components/admin/ComplaintsTab.jsx";
import CouponsTab from "../components/admin/CouponsTab.jsx";
import ReviewsTab from "../components/admin/ReviewsTab.jsx";
import AccountingTab from "../components/admin/AccountingTab.jsx";
import DonationsAdminTab from "../components/admin/DonationsAdminTab.jsx";
import {
  EditUserModal,
  ShopItemsModal,
  OrderDetailsModal,
  ScreenshotModal,
} from "../components/admin/AdminModals.jsx";
import UserActivityModal from "../components/admin/UserActivityModal.jsx";

const escapeCSVCell = (val) => {
  const str = String(val ?? "");
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${safe.replace(/"/g, '""')}"`;
};

function AdminDashboard() {
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const { userData, socket } = useSelector((state) => state.user);

  const [activeTab, setActiveTab] = useState("overview");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [alertsOpen, setAlertsOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [socketConnected, setSocketConnected] = useState(false);
  const [error, setError] = useState("");

  const [stats, setStats] = useState({});
  const [usersData, setUsersData] = useState([]);
  const [deliveryBoysData, setDeliveryBoysData] = useState([]);
  const [shopsData, setShopsData] = useState([]);
  const [shopsSearch, setShopsSearch] = useState("");
  const [shopsStatusFilter, setShopsStatusFilter] = useState("all");
  const [itemsData, setItemsData] = useState([]);
  const [ordersData, setOrdersData] = useState([]);
  const [analyticsData, setAnalyticsData] = useState(null);
  const [complaintsData, setComplaintsData] = useState([]);
  const [couponsData, setCouponsData] = useState([]);
  const [reviewsData, setReviewsData] = useState([]);
  const [accountingData, setAccountingData] = useState(null);
  const [bulkOrdersData, setBulkOrdersData] = useState([]);
  const [ngosData, setNgosData] = useState([]);
  const [donationsData, setDonationsData] = useState([]);
  const [liveActivities, setLiveActivities] = useState([]);

  // Users paginated states
  const [usersSearch, setUsersSearch] = useState("");
  const [usersRole, setUsersRole] = useState("");
  const [usersPage, setUsersPage] = useState(1);
  const [usersTotalPages, setUsersTotalPages] = useState(1);

  // Modals
  const [selectedUser, setSelectedUser] = useState(null);
  const [inspectUserId, setInspectUserId] = useState(null);
  const [editUserForm, setEditUserForm] = useState({ fullName: "", mobile: "", role: "", status: "" });
  const [selectedShop, setSelectedShop] = useState(null);
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [screenshotZoom, setScreenshotZoom] = useState(null);

  // Platform Settings (MongoDB)
  const [settingsForm, setSettingsForm] = useState({
    platformName: "Rebite",
    upiId: "rebite@upi",
    upiQrCodeUrl: "",
    deliveryFee: 40,
    freeDeliveryThreshold: 500,
    commissionPercent: 10,
    supportEmail: "neelpatel8422@gmail.com",
    defaultCutoffMinutes: 30,
    minRemainingMinutesToList: 45,
    requireFoodSafetyChecklist: true,
  });
  const [settingsSaving, setSettingsSaving] = useState(false);
  const [settingsStatus, setSettingsStatus] = useState({ type: "", message: "" });

  // Activity Logs states
  const [logsData, setLogsData] = useState([]);
  const [logsSearch, setLogsSearch] = useState("");
  const [logsType, setLogsType] = useState("");
  const [logsRole, setLogsRole] = useState("");
  const [logsStatus, setLogsStatus] = useState("");
  const [logsStartDate, setLogsStartDate] = useState("");
  const [logsEndDate, setLogsEndDate] = useState("");
  const [logsPage, setLogsPage] = useState(1);
  const [logsTotalPages, setLogsTotalPages] = useState(1);

  const fetchActivityLogs = async (pageOverride) => {
    try {
      const params = new URLSearchParams({
        search: logsSearch,
        activityType: logsType,
        userRole: logsRole,
        status: logsStatus,
        startDate: logsStartDate,
        endDate: logsEndDate,
        page: String(pageOverride ?? logsPage),
        limit: "15",
      });
      const res = await axios.get(`${serverUrl}/api/admin/activity-logs?${params.toString()}`, {
        withCredentials: true,
      });
      setLogsData(res.data.logs || []);
      setLogsTotalPages(res.data.totalPages || 1);
      if ((pageOverride ?? logsPage) === 1 && !logsSearch && !logsType && !logsRole && !logsStatus && !logsStartDate && !logsEndDate) {
        setLiveActivities(res.data.logs || []);
      }
    } catch (err) {
      console.error("Error fetching logs:", err);
    }
  };

  const fetchUsers = async (pageOverride) => {
    try {
      const params = new URLSearchParams({
        search: usersSearch,
        role: usersRole,
        page: String(pageOverride ?? usersPage),
        limit: "8",
      });
      const usersRes = await axios.get(`${serverUrl}/api/admin/users?${params.toString()}`, {
        withCredentials: true,
      });
      setUsersData(usersRes.data.users || []);
      setUsersTotalPages(usersRes.data.totalPages || 1);
    } catch (err) {
      console.error("Error fetching users:", err);
    }
  };

  const fetchData = async (isManualRefresh = false) => {
    if (isManualRefresh) setRefreshing(true);
    else setLoading(true);
    setError("");

    try {
      const [
        statsRes,
        shopsRes,
        itemsRes,
        ordersRes,
        deliveryRes,
        analyticsRes,
        settingsRes,
        complaintsRes,
        couponsRes,
        reviewsRes,
        accountingRes,
        bulkRes,
        ngosRes,
        donationsRes,
      ] = await Promise.all([
        axios.get(`${serverUrl}/api/admin/stats`, { withCredentials: true }),
        axios.get(`${serverUrl}/api/admin/shops`, { withCredentials: true }),
        axios.get(`${serverUrl}/api/admin/items`, { withCredentials: true }),
        axios.get(`${serverUrl}/api/admin/orders`, { withCredentials: true }),
        axios.get(`${serverUrl}/api/admin/delivery-boys`, { withCredentials: true }),
        axios.get(`${serverUrl}/api/admin/analytics`, { withCredentials: true }),
        axios.get(`${serverUrl}/api/admin/settings`, { withCredentials: true }),
        axios.get(`${serverUrl}/api/complaint/admin`, { withCredentials: true }),
        axios.get(`${serverUrl}/api/admin/coupons`, { withCredentials: true }),
        axios.get(`${serverUrl}/api/admin/reviews`, { withCredentials: true }),
        axios.get(`${serverUrl}/api/features/accounting-summary`, { withCredentials: true }),
        axios.get(`${serverUrl}/api/features/bulk-orders/admin`, { withCredentials: true }),
        axios.get(`${serverUrl}/api/donation/admin/ngos`, { withCredentials: true }),
        axios.get(`${serverUrl}/api/donation/admin/all`, { withCredentials: true }),
      ]);

      setStats(statsRes.data.stats || {});
      setShopsData(shopsRes.data || []);
      setItemsData(itemsRes.data || []);
      setOrdersData(ordersRes.data || []);
      setDeliveryBoysData(deliveryRes.data || []);
      setAnalyticsData(analyticsRes.data || null);
      setComplaintsData(complaintsRes.data || []);
      setCouponsData(couponsRes.data || []);
      setReviewsData(reviewsRes.data || []);
      setAccountingData(accountingRes.data || null);
      setBulkOrdersData(bulkRes.data || []);
      setNgosData(ngosRes.data || []);
      setDonationsData(donationsRes.data || []);

      if (settingsRes.data) {
        setSettingsForm({
          platformName: settingsRes.data.platformName || "Rebite",
          upiId: settingsRes.data.upiId || "rebite@upi",
          upiQrCodeUrl: settingsRes.data.upiQrCodeUrl || "",
          deliveryFee: settingsRes.data.deliveryFee ?? 40,
          freeDeliveryThreshold: settingsRes.data.freeDeliveryThreshold ?? 500,
          commissionPercent: settingsRes.data.commissionPercent ?? 10,
          supportEmail: settingsRes.data.supportEmail || "neelpatel8422@gmail.com",
          defaultCutoffMinutes: settingsRes.data.defaultCutoffMinutes ?? 30,
          minRemainingMinutesToList: settingsRes.data.minRemainingMinutesToList ?? 45,
          requireFoodSafetyChecklist: settingsRes.data.requireFoodSafetyChecklist ?? true,
        });
      }

      await Promise.all([fetchUsers(), fetchActivityLogs()]);
    } catch (err) {
      console.error(err);
      setError(err?.response?.data?.message || "Failed to load admin console data.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!loading) fetchUsers();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [usersPage, usersRole]);

  useEffect(() => {
    if (!loading) fetchActivityLogs();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [logsPage, logsType, logsRole, logsStatus, logsStartDate, logsEndDate]);

  // Real-time Socket.IO live admin activity feed
  useEffect(() => {
    if (!socket) return;

    const handleConnect = () => setSocketConnected(true);
    const handleDisconnect = () => setSocketConnected(false);
    const handleAdminActivity = (activity) => {
      setLiveActivities((prev) => [activity, ...prev].slice(0, 40));
      setLogsData((prev) => (logsPage === 1 ? [activity, ...prev].slice(0, 15) : prev));
    };

    if (socket.connected) setSocketConnected(true);
    socket.on("connect", handleConnect);
    socket.on("disconnect", handleDisconnect);
    socket.on("adminActivity", handleAdminActivity);

    return () => {
      socket.off("connect", handleConnect);
      socket.off("disconnect", handleDisconnect);
      socket.off("adminActivity", handleAdminActivity);
    };
  }, [socket, logsPage]);

  const handleLogOut = async () => {
    try {
      await axios.get(`${serverUrl}/api/auth/signout`, { withCredentials: true });
      dispatch(setUserData(null));
      navigate("/signin");
    } catch (err) {
      console.error("Signout failed:", err);
    }
  };

  const handleExportCSV = () => {
    if (logsData.length === 0) {
      alert("No activity logs available to export.");
      return;
    }
    const headers = ["Date", "Type", "Action", "User", "Role", "Email", "Description", "Status", "IP Address"];
    const rows = logsData.map((log) => [
      new Date(log.createdAt).toLocaleString(),
      log.activityType,
      log.action,
      log.userName,
      log.userRole,
      log.email,
      log.description,
      log.status,
      log.ipAddress,
    ]);
    const csvContent = [headers, ...rows].map((row) => row.map(escapeCSVCell).join(",")).join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `rebite_audit_logs_${Date.now()}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  // User Actions
  const handleEditUserClick = (u) => {
    setSelectedUser(u);
    setEditUserForm({
      fullName: u.fullName || "",
      mobile: u.mobile || "",
      role: u.role || "user",
      status: u.status || "active",
    });
  };

  const handleSaveUser = async (e) => {
    e.preventDefault();
    try {
      await axios.put(`${serverUrl}/api/admin/users/${selectedUser._id}`, editUserForm, {
        withCredentials: true,
      });
      setSelectedUser(null);
      await fetchData(true);
    } catch (err) {
      alert(err?.response?.data?.message || "Failed to update user details");
    }
  };

  const handleSuspendToggle = async (u) => {
    const targetStatus = u.status === "suspended" ? "active" : "suspended";
    try {
      await axios.put(
        `${serverUrl}/api/admin/users/${u._id}`,
        { status: targetStatus },
        { withCredentials: true }
      );
      await Promise.all([
        fetchUsers(),
        axios.get(`${serverUrl}/api/admin/delivery-boys`, { withCredentials: true }).then((r) => setDeliveryBoysData(r.data || [])),
      ]);
    } catch (err) {
      alert(err?.response?.data?.message || "Failed to change user status");
    }
  };

  const handleDeleteUser = async (userId) => {
    if (!window.confirm("Are you sure you want to permanently delete this user account?")) return;
    try {
      await axios.delete(`${serverUrl}/api/admin/users/${userId}`, { withCredentials: true });
      await fetchData(true);
    } catch (err) {
      alert(err?.response?.data?.message || "Failed to delete user account");
    }
  };

  // Shop & Item Actions
  const handleShopStatusUpdate = async (shopId, newStatus) => {
    try {
      await axios.put(
        `${serverUrl}/api/admin/shops/${shopId}`,
        { status: newStatus },
        { withCredentials: true }
      );
      setShopsData((prev) => prev.map((s) => (s._id === shopId ? { ...s, status: newStatus } : s)));
      const statsRes = await axios.get(`${serverUrl}/api/admin/stats`, { withCredentials: true });
      setStats(statsRes.data.stats || {});
    } catch (err) {
      alert(err?.response?.data?.message || "Failed to update shop status");
    }
  };

  const handleDeleteItem = async (itemId) => {
    if (!window.confirm("Remove this food item from the platform?")) return;
    try {
      await axios.delete(`${serverUrl}/api/admin/items/${itemId}`, { withCredentials: true });
      setItemsData((prev) => prev.filter((i) => i._id !== itemId));
      setShopsData((prev) =>
        prev.map((s) => ({ ...s, items: (s.items || []).filter((i) => i._id !== itemId) }))
      );
      setSelectedShop((prev) =>
        prev ? { ...prev, items: (prev.items || []).filter((i) => i._id !== itemId) } : null
      );
      const statsRes = await axios.get(`${serverUrl}/api/admin/stats`, { withCredentials: true });
      setStats(statsRes.data.stats || {});
    } catch (err) {
      alert(err?.response?.data?.message || "Failed to delete item");
    }
  };

  const handleItemSafetyAction = async (itemId, action) => {
    const label = action === "flag" ? "flag and hide this item from customers" : "restore and mark this item as safety verified";
    if (!window.confirm(`Are you sure you want to ${label}?`)) return;
    try {
      await axios.patch(
        `${serverUrl}/api/admin/items/${itemId}/safety`,
        { action },
        { withCredentials: true }
      );
      const itemsRes = await axios.get(`${serverUrl}/api/admin/items`, { withCredentials: true });
      setItemsData(itemsRes.data || []);
    } catch (err) {
      alert(err?.response?.data?.message || "Failed to update food safety status");
    }
  };

  // Order Manual Override
  const handleOverrideOrderStatus = async (orderId, shopOrderId, newStatus) => {
    try {
      await axios.put(
        `${serverUrl}/api/admin/orders/${orderId}/shop-orders/${shopOrderId}/status`,
        { status: newStatus },
        { withCredentials: true }
      );
      const [ordersRes, statsRes, analyticsRes] = await Promise.all([
        axios.get(`${serverUrl}/api/admin/orders`, { withCredentials: true }),
        axios.get(`${serverUrl}/api/admin/stats`, { withCredentials: true }),
        axios.get(`${serverUrl}/api/admin/analytics`, { withCredentials: true }),
      ]);
      const updatedOrders = ordersRes.data || [];
      setOrdersData(updatedOrders);
      setStats(statsRes.data.stats || {});
      setAnalyticsData(analyticsRes.data || null);
      const updatedSelected = updatedOrders.find((o) => o._id === orderId);
      if (updatedSelected) setSelectedOrder(updatedSelected);
    } catch (err) {
      alert(err?.response?.data?.message || "Failed to override order status");
    }
  };

  // Payment Verification Actions
  const handleVerifyPayment = async (orderId, action) => {
    if (!window.confirm(`Are you sure you want to ${action} this payment?`)) return;
    try {
      await axios.post(
        `${serverUrl}/api/admin/payments/${orderId}/verify`,
        { action },
        { withCredentials: true }
      );
      const [ordersRes, statsRes] = await Promise.all([
        axios.get(`${serverUrl}/api/admin/orders`, { withCredentials: true }),
        axios.get(`${serverUrl}/api/admin/stats`, { withCredentials: true }),
      ]);
      setOrdersData(ordersRes.data || []);
      setStats(statsRes.data.stats || {});
      setScreenshotZoom(null);
    } catch (err) {
      alert(err?.response?.data?.message || "Failed to execute verification action");
    }
  };

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    setSettingsSaving(true);
    setSettingsStatus({ type: "", message: "" });
    try {
      const res = await axios.put(`${serverUrl}/api/admin/settings`, settingsForm, {
        withCredentials: true,
      });
      if (res.data?.settings) {
        setSettingsForm({
          platformName: res.data.settings.platformName,
          upiId: res.data.settings.upiId,
          upiQrCodeUrl: res.data.settings.upiQrCodeUrl || "",
          deliveryFee: res.data.settings.deliveryFee,
          freeDeliveryThreshold: res.data.settings.freeDeliveryThreshold,
          commissionPercent: res.data.settings.commissionPercent ?? 10,
          supportEmail: res.data.settings.supportEmail,
          defaultCutoffMinutes: res.data.settings.defaultCutoffMinutes ?? 30,
          minRemainingMinutesToList: res.data.settings.minRemainingMinutesToList ?? 45,
          requireFoodSafetyChecklist: res.data.settings.requireFoodSafetyChecklist ?? true,
        });
      }
      setSettingsStatus({ type: "success", message: "Settings saved to database." });
    } catch (err) {
      setSettingsStatus({
        type: "error",
        message: err?.response?.data?.message || "Failed to save settings.",
      });
    } finally {
      setSettingsSaving(false);
    }
  };

  const handleUpdateComplaint = async (complaintId, payload) => {
    try {
      const res = await axios.patch(
        `${serverUrl}/api/complaint/admin/${complaintId}`,
        payload,
        { withCredentials: true }
      );
      setComplaintsData((prev) =>
        prev.map((c) => (c._id === complaintId ? res.data : c))
      );
    } catch (err) {
      alert(err?.response?.data?.message || "Failed to update complaint");
    }
  };

  const handleSuspendShopFromComplaint = async (complaintId, shopId, shopName) => {
    if (!window.confirm(`Immediately suspend "${shopName}" and delist all its food items due to this complaint?`)) return;
    try {
      const res = await axios.post(
        `${serverUrl}/api/complaint/admin/${complaintId}/suspend-shop`,
        { shopId },
        { withCredentials: true }
      );
      if (res.data?.complaint) {
        setComplaintsData((prev) =>
          prev.map((c) => (c._id === complaintId ? res.data.complaint : c))
        );
      }
      const [shopsRes, itemsRes, statsRes] = await Promise.all([
        axios.get(`${serverUrl}/api/admin/shops`, { withCredentials: true }),
        axios.get(`${serverUrl}/api/admin/items`, { withCredentials: true }),
        axios.get(`${serverUrl}/api/admin/stats`, { withCredentials: true }),
      ]);
      setShopsData(shopsRes.data || []);
      setItemsData(itemsRes.data || []);
      setStats(statsRes.data.stats || {});
    } catch (err) {
      alert(err?.response?.data?.message || "Failed to suspend business");
    }
  };

  const handleCreateCoupon = async (payload) => {
    try {
      const res = await axios.post(`${serverUrl}/api/admin/coupons`, payload, {
        withCredentials: true,
      });
      setCouponsData((prev) => [res.data, ...prev]);
      return true;
    } catch (err) {
      alert(err?.response?.data?.message || "Failed to create coupon");
      return false;
    }
  };

  const handleToggleCoupon = async (couponId) => {
    try {
      const res = await axios.patch(
        `${serverUrl}/api/admin/coupons/${couponId}/toggle`,
        {},
        { withCredentials: true }
      );
      setCouponsData((prev) => prev.map((c) => (c._id === couponId ? res.data : c)));
    } catch (err) {
      alert(err?.response?.data?.message || "Failed to toggle coupon");
    }
  };

  const handleDeleteCoupon = async (couponId) => {
    if (!window.confirm("Delete this promotional coupon?")) return;
    try {
      await axios.delete(`${serverUrl}/api/admin/coupons/${couponId}`, { withCredentials: true });
      setCouponsData((prev) => prev.filter((c) => c._id !== couponId));
    } catch (err) {
      alert(err?.response?.data?.message || "Failed to delete coupon");
    }
  };

  const handleDeleteReview = async (reviewId) => {
    if (!window.confirm("Remove this review and recalculate the restaurant rating?")) return;
    try {
      await axios.delete(`${serverUrl}/api/admin/reviews/${reviewId}`, { withCredentials: true });
      setReviewsData((prev) => prev.filter((r) => r._id !== reviewId));
      const shopsRes = await axios.get(`${serverUrl}/api/admin/shops`, { withCredentials: true });
      setShopsData(shopsRes.data || []);
    } catch (err) {
      alert(err?.response?.data?.message || "Failed to remove review");
    }
  };

  const handleUpdateBulkOrder = async (bulkId, payload) => {
    try {
      const res = await axios.patch(
        `${serverUrl}/api/features/bulk-orders/admin/${bulkId}`,
        payload,
        { withCredentials: true }
      );
      setBulkOrdersData((prev) => prev.map((b) => (b._id === bulkId ? res.data : b)));
    } catch (err) {
      alert(err?.response?.data?.message || "Failed to update bulk order");
    }
  };

  const handleUpdateNgoStatus = async (ngoId, status) => {
    try {
      const res = await axios.patch(
        `${serverUrl}/api/donation/admin/ngos/${ngoId}`,
        { status },
        { withCredentials: true }
      );
      setNgosData((prev) => prev.map((n) => (n._id === ngoId ? res.data : n)));
    } catch (err) {
      alert(err?.response?.data?.message || "Failed to update NGO status");
    }
  };

  const handleApproveRider = async (riderId, action) => {
    const label = action === "approve" ? "approve this delivery partner" : "reject this delivery partner's documents";
    if (!window.confirm(`Are you sure you want to ${label}?`)) return;
    try {
      await axios.patch(
        `${serverUrl}/api/admin/delivery-boys/${riderId}/approval`,
        { action },
        { withCredentials: true }
      );
      const deliveryRes = await axios.get(`${serverUrl}/api/admin/delivery-boys`, { withCredentials: true });
      setDeliveryBoysData(deliveryRes.data || []);
    } catch (err) {
      alert(err?.response?.data?.message || "Failed to update delivery partner approval");
    }
  };

  const pendingPayments = ordersData.filter((o) => o.paymentStatus === "Under Verification");
  const pendingShopsList = shopsData.filter((s) => s.status === "pending");
  const openComplaintsCount = complaintsData.filter((c) => c.status === "open" || c.status === "in_progress").length;
  const totalAlerts = pendingPayments.length + pendingShopsList.length + openComplaintsCount + (stats.expiredItems || 0);

  const navGroups = [
    {
      label: "Operations",
      items: [
        { id: "overview", name: "Overview", icon: <MdDashboard /> },
        { id: "orders", name: "Live Orders", icon: <MdShoppingCart />, badge: stats.pendingOrders || 0 },
        { id: "payments", name: "Payments", icon: <MdOutlinePayments />, badge: pendingPayments.length },
        { id: "food", name: "Food Rescue", icon: <MdFastfood />, badge: stats.expiredItems || 0, danger: true },
      ],
    },
    {
      label: "Ecosystem",
      items: [
        { id: "shops", name: "Shops & Partners", icon: <MdStorefront />, badge: pendingShopsList.length },
        { id: "delivery", name: "Delivery Fleet", icon: <MdDeliveryDining /> },
        { id: "users", name: "Users", icon: <MdPeople /> },
        { id: "complaints", name: "Complaints", icon: <MdSupportAgent />, badge: openComplaintsCount },
        { id: "coupons", name: "Coupons", icon: <MdLocalOffer /> },
        { id: "reviews", name: "Reviews", icon: <MdRateReview /> },
        { id: "donations", name: "NGOs & Donations", icon: <MdVolunteerActivism /> },
      ],
    },
    {
      label: "Intelligence",
      items: [
        { id: "accounting", name: "Accounting & Bulk", icon: <MdAccountBalanceWallet /> },
        { id: "analytics", name: "Analytics", icon: <MdAnalytics /> },
        { id: "logs", name: "Audit Logs", icon: <MdHistory /> },
      ],
    },
    {
      label: "System",
      items: [
        { id: "profile", name: "Admin Profile", icon: <MdAccountCircle /> },
        { id: "settings", name: "Settings", icon: <MdSettings /> },
      ],
    },
  ];

  const pageTitleMap = {
    overview: "Operations Overview",
    orders: "Live Orders Control",
    payments: "Payment Verification Center",
    food: "Food Rescue & Expiry Radar",
    shops: "Partner Restaurants",
    delivery: "Delivery Fleet Command",
    users: "User Management",
    complaints: "Complaints & Safety Reports",
    coupons: "Promotional Coupons",
    reviews: "Reviews Moderation",
    donations: "NGOs & Food Donations",
    accounting: "Accounting, Commissions & Bulk Orders",
    analytics: "Business & Impact Analytics",
    logs: "Platform Audit Trail",
    profile: "Super Admin Profile",
    settings: "Platform Configuration",
  };

  const filteredShops = shopsData.filter((s) => {
    if (shopsStatusFilter !== "all" && (s.status || "approved") !== shopsStatusFilter) return false;
    const q = shopsSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      (s.name || "").toLowerCase().includes(q) ||
      (s.city || "").toLowerCase().includes(q) ||
      (s.owner?.fullName || "").toLowerCase().includes(q)
    );
  });

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F6F7FB]">
        <div className="text-center space-y-4">
          <ClipLoader size={44} color="#F97316" />
          <p className="text-xs font-bold text-gray-500 tracking-wide">Initializing Rebite Ops Console...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F6F7FB] flex text-gray-800 relative">
      {sidebarOpen && (
        <div className="fixed inset-0 bg-black/50 z-40 lg:hidden" onClick={() => setSidebarOpen(false)} />
      )}

      {/* ================= EXECUTIVE DARK SIDEBAR ================= */}
      <aside
        className={`fixed lg:static inset-y-0 left-0 z-50 w-64 bg-slate-900 text-slate-300 flex flex-col justify-between shrink-0 transform transition-transform duration-200 ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
        }`}
      >
        <div className="p-5 overflow-y-auto">
          <div className="flex items-center justify-between gap-2 pb-5 border-b border-slate-800">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-orange-500 to-orange-600 flex items-center justify-center text-white text-lg font-black shadow-lg shadow-orange-500/20">
                R
              </div>
              <div>
                <p className="text-sm font-black text-white leading-tight tracking-tight">Rebite Ops</p>
                <p className="text-[10px] font-bold text-orange-400 uppercase tracking-widest">Admin Console</p>
              </div>
            </div>
            <button className="lg:hidden text-slate-400 hover:text-white" onClick={() => setSidebarOpen(false)}>
              <MdClose size={20} />
            </button>
          </div>

          <div className="mt-5 space-y-5">
            {navGroups.map((group) => (
              <div key={group.label}>
                <p className="px-3 mb-1.5 text-[10px] font-bold uppercase tracking-widest text-slate-500">
                  {group.label}
                </p>
                <div className="space-y-0.5">
                  {group.items.map((tab) => {
                    const active = activeTab === tab.id;
                    return (
                      <button
                        key={tab.id}
                        onClick={() => {
                          setActiveTab(tab.id);
                          setSidebarOpen(false);
                        }}
                        className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                          active
                            ? "bg-orange-500 text-white shadow-md shadow-orange-500/20"
                            : "text-slate-300 hover:bg-slate-800 hover:text-white"
                        }`}
                      >
                        <span className="flex items-center gap-3">
                          <span className="text-base">{tab.icon}</span>
                          <span>{tab.name}</span>
                        </span>
                        {tab.badge > 0 && (
                          <span
                            className={`text-[10px] font-black px-2 py-0.5 rounded-full ${
                              active
                                ? "bg-white text-orange-600"
                                : tab.danger
                                ? "bg-red-500/20 text-red-400"
                                : "bg-orange-500/20 text-orange-400"
                            }`}
                          >
                            {tab.badge}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="p-4 border-t border-slate-800 space-y-3">
          <div className="px-3 py-2 rounded-xl bg-slate-800/70">
            <p className="text-[11px] font-bold text-white truncate">{userData?.fullName}</p>
            <p className="text-[10px] text-slate-400 truncate font-mono">{userData?.email}</p>
          </div>
          <button
            onClick={handleLogOut}
            className="w-full flex items-center gap-2.5 px-3 py-2.5 text-red-400 hover:bg-red-500/10 hover:text-red-300 rounded-xl text-xs font-bold transition cursor-pointer"
          >
            <MdLogout className="text-base" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* ================= MAIN WORKSPACE ================= */}
      <main className="flex-1 flex flex-col min-w-0">
        {/* TOPBAR */}
        <header className="bg-white border-b border-gray-200 h-16 flex items-center justify-between px-4 sm:px-8 shrink-0 sticky top-0 z-30">
          <div className="flex items-center gap-3 min-w-0">
            <button
              className="lg:hidden p-2 rounded-lg text-gray-600 hover:bg-gray-100"
              onClick={() => setSidebarOpen(true)}
            >
              <MdMenu size={22} />
            </button>
            <div className="min-w-0">
              <h1 className="text-sm sm:text-base font-black text-gray-900 truncate">
                {pageTitleMap[activeTab]}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3">
            {/* Live Indicator */}
            <div
              className={`hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-extrabold uppercase border ${
                socketConnected
                  ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                  : "bg-gray-50 text-gray-500 border-gray-200"
              }`}
            >
              <span className={`w-1.5 h-1.5 rounded-full ${socketConnected ? "bg-emerald-500 animate-pulse" : "bg-gray-400"}`} />
              {socketConnected ? "Live" : "Offline"}
            </div>

            {/* Alerts Bell */}
            <div className="relative">
              <button
                onClick={() => setAlertsOpen((p) => !p)}
                className="relative p-2 rounded-xl text-gray-500 hover:text-gray-900 hover:bg-gray-100 transition cursor-pointer"
                title="Pending Alerts"
              >
                <MdNotifications size={20} />
                {totalAlerts > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 bg-red-500 text-white text-[9px] font-black rounded-full min-w-[16px] h-4 px-1 flex items-center justify-center">
                    {totalAlerts}
                  </span>
                )}
              </button>
              {alertsOpen && (
                <div className="absolute right-0 top-11 w-72 bg-white border border-gray-200 rounded-2xl shadow-xl p-4 space-y-2 z-40 text-xs">
                  <p className="font-extrabold text-gray-900 pb-1 border-b border-gray-100">Operations Alerts</p>
                  <button
                    onClick={() => { setActiveTab("payments"); setAlertsOpen(false); }}
                    className="w-full flex justify-between items-center py-2 px-2.5 rounded-xl hover:bg-orange-50 text-left cursor-pointer"
                  >
                    <span className="font-semibold text-gray-700">Pending UPI Payments</span>
                    <span className="font-black text-orange-600">{pendingPayments.length}</span>
                  </button>
                  <button
                    onClick={() => { setActiveTab("shops"); setAlertsOpen(false); }}
                    className="w-full flex justify-between items-center py-2 px-2.5 rounded-xl hover:bg-amber-50 text-left cursor-pointer"
                  >
                    <span className="font-semibold text-gray-700">Shops Awaiting Approval</span>
                    <span className="font-black text-amber-600">{pendingShopsList.length}</span>
                  </button>
                  <button
                    onClick={() => { setActiveTab("food"); setAlertsOpen(false); }}
                    className="w-full flex justify-between items-center py-2 px-2.5 rounded-xl hover:bg-red-50 text-left cursor-pointer"
                  >
                    <span className="font-semibold text-gray-700">Expired Food Items</span>
                    <span className="font-black text-red-600">{stats.expiredItems || 0}</span>
                  </button>
                </div>
              )}
            </div>

            <button
              onClick={() => fetchData(true)}
              disabled={refreshing}
              title="Refresh all data"
              className="p-2 text-gray-500 hover:text-gray-900 hover:bg-gray-100 rounded-xl transition cursor-pointer disabled:opacity-50"
            >
              <MdRefresh size={20} className={refreshing ? "animate-spin" : ""} />
            </button>

            <div className="w-px h-6 bg-gray-200 hidden sm:block" />

            <div className="w-8 h-8 rounded-full bg-orange-500 text-white flex items-center justify-center font-black text-xs shrink-0">
              {userData?.fullName?.slice(0, 1).toUpperCase() || "A"}
            </div>
          </div>
        </header>

        {/* CONTENT */}
        <div className="p-4 sm:p-7 overflow-y-auto flex-1">
          {error && (
            <div className="mb-6 bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-2xl text-xs font-bold flex items-center justify-between gap-4">
              <span>{error}</span>
              <button onClick={() => fetchData(true)} className="underline cursor-pointer shrink-0">
                Retry
              </button>
            </div>
          )}

          {activeTab === "overview" && (
            <OverviewTab
              stats={stats}
              analyticsData={analyticsData}
              liveActivities={liveActivities}
              pendingPayments={pendingPayments}
              pendingShopsList={pendingShopsList}
              onNavigateTab={setActiveTab}
              onInspectPayment={setScreenshotZoom}
              onVerifyPayment={handleVerifyPayment}
              onApproveShop={handleShopStatusUpdate}
            />
          )}

          {activeTab === "orders" && (
            <OrdersTab ordersData={ordersData} onViewOrder={setSelectedOrder} />
          )}

          {activeTab === "food" && (
            <FoodRescueTab
              itemsData={itemsData}
              onDeleteItem={handleDeleteItem}
              onSafetyAction={handleItemSafetyAction}
            />
          )}

          {activeTab === "delivery" && (
            <FleetTab
              deliveryBoysData={deliveryBoysData}
              onSuspendToggle={handleSuspendToggle}
              onInspectUser={setInspectUserId}
              onApproveRider={handleApproveRider}
            />
          )}

          {activeTab === "complaints" && (
            <ComplaintsTab
              complaintsData={complaintsData}
              onUpdateComplaint={handleUpdateComplaint}
              onSuspendShop={handleSuspendShopFromComplaint}
            />
          )}

          {activeTab === "coupons" && (
            <CouponsTab
              couponsData={couponsData}
              onCreateCoupon={handleCreateCoupon}
              onToggleCoupon={handleToggleCoupon}
              onDeleteCoupon={handleDeleteCoupon}
            />
          )}

          {activeTab === "reviews" && (
            <ReviewsTab
              reviewsData={reviewsData}
              onDeleteReview={handleDeleteReview}
            />
          )}

          {activeTab === "donations" && (
            <DonationsAdminTab
              ngosData={ngosData}
              donationsData={donationsData}
              onUpdateNgoStatus={handleUpdateNgoStatus}
            />
          )}

          {activeTab === "accounting" && (
            <AccountingTab
              accountingData={accountingData}
              bulkOrdersData={bulkOrdersData}
              onUpdateBulkOrder={handleUpdateBulkOrder}
            />
          )}

          {activeTab === "analytics" && <AnalyticsTab analyticsData={analyticsData} />}

          {/* SHOPS & PARTNERS */}
          {activeTab === "shops" && (
            <div className="space-y-5">
              <div className="bg-white border border-gray-200 rounded-2xl p-4 shadow-xs flex flex-col sm:flex-row gap-3 justify-between">
                <div className="relative flex-1 sm:max-w-md">
                  <MdOutlineSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-lg" />
                  <input
                    type="text"
                    placeholder="Search restaurant, city, or owner..."
                    value={shopsSearch}
                    onChange={(e) => setShopsSearch(e.target.value)}
                    className="w-full bg-gray-50 border border-gray-200 rounded-xl pl-10 pr-4 py-2 text-xs focus:outline-none focus:border-orange-500"
                  />
                </div>
                <select
                  value={shopsStatusFilter}
                  onChange={(e) => setShopsStatusFilter(e.target.value)}
                  className="bg-white border border-gray-200 rounded-xl px-4 py-2 text-xs font-semibold text-gray-600 outline-none"
                >
                  <option value="all">All Statuses</option>
                  <option value="pending">Pending</option>
                  <option value="approved">Approved</option>
                  <option value="rejected">Rejected</option>
                  <option value="disabled">Disabled</option>
                </select>
              </div>

              <div className="bg-white border border-gray-200 rounded-2xl overflow-hidden shadow-xs">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="bg-gray-50 border-b border-gray-200 text-gray-400 font-bold uppercase tracking-wider">
                        <th className="py-3.5 px-5">Restaurant</th>
                        <th className="py-3.5 px-5">Owner</th>
                        <th className="py-3.5 px-5">Orders / Revenue</th>
                        <th className="py-3.5 px-5">Inventory</th>
                        <th className="py-3.5 px-5">Status</th>
                        <th className="py-3.5 px-5 text-center">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredShops.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="py-10 text-center text-gray-400">
                            No partner restaurants match your filter.
                          </td>
                        </tr>
                      ) : (
                        filteredShops.map((s) => (
                          <tr key={s._id} className="border-b border-gray-100 hover:bg-gray-50/50 font-medium text-gray-700">
                            <td className="py-3.5 px-5">
                              <div className="flex items-center gap-3">
                                <img src={s.image} alt={s.name} className="w-10 h-10 object-cover rounded-xl border border-gray-200 shrink-0" />
                                <div>
                                  <p className="font-bold text-gray-900">{s.name}</p>
                                  <p className="text-[10px] text-gray-400">{s.city}, {s.state}</p>
                                </div>
                              </div>
                            </td>
                            <td className="py-3.5 px-5">
                              {s.owner?._id ? (
                                <button
                                  type="button"
                                  onClick={() => setInspectUserId(s.owner._id)}
                                  className="text-left group cursor-pointer"
                                >
                                  <p className="font-bold text-gray-800 group-hover:text-orange-600 underline-offset-2 group-hover:underline">
                                    {s.owner.fullName}
                                  </p>
                                  <p className="text-[10px] text-gray-400">{s.owner.mobile || s.owner.email}</p>
                                </button>
                              ) : (
                                <p className="font-bold text-gray-400">Unregistered</p>
                              )}
                            </td>
                            <td className="py-3.5 px-5">
                              <p className="font-black text-gray-900">₹{s.totalRevenue || 0}</p>
                              <p className="text-[10px] text-gray-400">{s.orderCount || 0} orders</p>
                            </td>
                            <td className="py-3.5 px-5">
                              <button
                                onClick={() => setSelectedShop(s)}
                                className="text-orange-600 font-bold underline cursor-pointer"
                              >
                                {s.items?.length || 0} items
                              </button>
                            </td>
                            <td className="py-3.5 px-5">
                              <span
                                className={`px-2.5 py-0.5 text-[10px] font-bold rounded-full capitalize border ${
                                  (s.status || "approved") === "approved"
                                    ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                    : (s.status || "approved") === "pending"
                                    ? "bg-amber-50 text-amber-700 border-amber-200"
                                    : "bg-red-50 text-red-600 border-red-200"
                                }`}
                              >
                                {s.status || "approved"}
                              </span>
                            </td>
                            <td className="py-3.5 px-5 text-center">
                              <div className="flex items-center justify-center gap-1.5">
                                <button
                                  onClick={() => handleShopStatusUpdate(s._id, "approved")}
                                  className="bg-emerald-500 hover:bg-emerald-600 text-white text-[10px] font-bold px-2.5 py-1.5 rounded-lg cursor-pointer"
                                >
                                  Approve
                                </button>
                                <button
                                  onClick={() => handleShopStatusUpdate(s._id, "rejected")}
                                  className="bg-red-500 hover:bg-red-600 text-white text-[10px] font-bold px-2.5 py-1.5 rounded-lg cursor-pointer"
                                >
                                  Reject
                                </button>
                                <button
                                  onClick={() => handleShopStatusUpdate(s._id, "disabled")}
                                  className="bg-gray-100 hover:bg-gray-200 text-gray-600 text-[10px] font-bold px-2.5 py-1.5 rounded-lg cursor-pointer"
                                >
                                  Disable
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* PAYMENTS */}
          {activeTab === "payments" && (() => {
            const verifiedTotal = ordersData
              .filter((o) => o.paymentStatus === "Verified")
              .reduce((sum, o) => sum + (Number(o.totalAmount) || 0), 0);
            const refundedTotal = ordersData
              .filter((o) => o.paymentStatus === "Refunded")
              .reduce((sum, o) => sum + (Number(o.totalAmount) || 0), 0);
            const commissionRate = Number(settingsForm.commissionPercent ?? 10);
            const commissionEarned = Math.round((verifiedTotal * commissionRate) / 100);
            return (
            <div className="bg-white border border-gray-200 rounded-2xl overflow-hidden shadow-xs">
              <div className="p-5 border-b border-gray-200 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div>
                  <h3 className="text-sm font-extrabold text-gray-900">Manual UPI Payment Verification & Commissions</h3>
                  <p className="text-xs text-gray-400 mt-0.5">Inspect payment screenshots, verify 12-digit UTRs, approve, refund, and track platform commission.</p>
                </div>
                <div className="flex flex-wrap gap-2 text-[11px]">
                  <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl px-3 py-1.5 font-bold">
                    Verified: ₹{verifiedTotal.toLocaleString("en-IN")}
                  </div>
                  <div className="bg-orange-50 border border-orange-200 text-orange-800 rounded-xl px-3 py-1.5 font-bold">
                    Commission ({commissionRate}%): ₹{commissionEarned.toLocaleString("en-IN")}
                  </div>
                  <div className="bg-gray-100 border border-gray-200 text-gray-700 rounded-xl px-3 py-1.5 font-bold">
                    Refunded: ₹{refundedTotal.toLocaleString("en-IN")}
                  </div>
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-gray-50 border-b border-gray-200 text-gray-400 font-bold uppercase tracking-wider">
                      <th className="py-3.5 px-5">Order</th>
                      <th className="py-3.5 px-5">Customer</th>
                      <th className="py-3.5 px-5">Amount</th>
                      <th className="py-3.5 px-5 font-mono">UTR</th>
                      <th className="py-3.5 px-5 text-center">Receipt</th>
                      <th className="py-3.5 px-5 text-center">Status</th>
                      <th className="py-3.5 px-5 text-center">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {ordersData.filter((o) => o.paymentMethod === "online" && o.paymentUTR).length === 0 ? (
                      <tr>
                        <td colSpan={7} className="py-10 text-center text-gray-400">
                          No manual UPI payment submissions yet.
                        </td>
                      </tr>
                    ) : (
                      ordersData
                        .filter((o) => o.paymentMethod === "online" && o.paymentUTR)
                        .map((o) => (
                          <tr key={o._id} className="border-b border-gray-100 font-medium text-gray-700">
                            <td className="py-3.5 px-5 font-mono font-bold">#{String(o._id).slice(-6).toUpperCase()}</td>
                            <td className="py-3.5 px-5">{o.user?.fullName || "Anonymous"}</td>
                            <td className="py-3.5 px-5 font-black">₹{o.totalAmount}</td>
                            <td className="py-3.5 px-5 font-mono text-orange-600">{o.paymentUTR}</td>
                            <td className="py-3.5 px-5 text-center">
                              {o.paymentScreenshot ? (
                                <button
                                  onClick={() => setScreenshotZoom(o)}
                                  className="bg-orange-50 text-orange-600 border border-orange-200 text-[10px] font-bold px-2.5 py-1.5 rounded-lg cursor-pointer"
                                >
                                  View Receipt
                                </button>
                              ) : (
                                <span className="text-gray-300">None</span>
                              )}
                            </td>
                            <td className="py-3.5 px-5 text-center">
                              <span
                                className={`px-2 py-0.5 text-[10px] font-bold rounded-full border ${
                                  o.paymentStatus === "Verified"
                                    ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                    : o.paymentStatus === "Under Verification"
                                    ? "bg-amber-50 text-amber-700 border-amber-200"
                                    : "bg-red-50 text-red-600 border-red-200"
                                }`}
                              >
                                {o.paymentStatus}
                              </span>
                            </td>
                            <td className="py-3.5 px-5 text-center">
                              <div className="flex items-center justify-center gap-1.5">
                                {o.paymentStatus !== "Verified" && (
                                  <button
                                    onClick={() => handleVerifyPayment(o._id, "approve")}
                                    className="bg-emerald-500 hover:bg-emerald-600 text-white text-[10px] font-bold px-2.5 py-1.5 rounded-lg cursor-pointer"
                                  >
                                    Approve
                                  </button>
                                )}
                                {o.paymentStatus !== "Verified" && o.paymentStatus !== "Rejected" && (
                                  <button
                                    onClick={() => handleVerifyPayment(o._id, "reject")}
                                    className="bg-red-500 hover:bg-red-600 text-white text-[10px] font-bold px-2.5 py-1.5 rounded-lg cursor-pointer"
                                  >
                                    Reject
                                  </button>
                                )}
                                {o.paymentStatus === "Verified" && (
                                  <button
                                    onClick={() => handleVerifyPayment(o._id, "refund")}
                                    className="bg-gray-200 hover:bg-gray-300 text-gray-700 text-[10px] font-bold px-2.5 py-1.5 rounded-lg cursor-pointer"
                                  >
                                    Refund
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
            );
          })()}

          {/* USERS */}
          {activeTab === "users" && (
            <div className="space-y-5">
              <div className="flex flex-col sm:flex-row justify-between items-stretch sm:items-center gap-3 bg-white border border-gray-200 rounded-2xl p-4 shadow-xs">
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    setUsersPage(1);
                    fetchUsers(1);
                  }}
                  className="flex gap-2 w-full sm:max-w-md"
                >
                  <div className="relative flex-1">
                    <MdOutlineSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-lg" />
                    <input
                      type="text"
                      placeholder="Search by name, email, or phone..."
                      value={usersSearch}
                      onChange={(e) => setUsersSearch(e.target.value)}
                      className="w-full bg-gray-50 border border-gray-200 rounded-xl pl-10 pr-4 py-2 text-xs focus:outline-none focus:border-orange-500"
                    />
                  </div>
                  <button
                    type="submit"
                    className="bg-orange-500 hover:bg-orange-600 text-white text-xs font-bold px-4 py-2 rounded-xl cursor-pointer"
                  >
                    Search
                  </button>
                </form>

                <select
                  value={usersRole}
                  onChange={(e) => {
                    setUsersRole(e.target.value);
                    setUsersPage(1);
                  }}
                  className="bg-white border border-gray-200 rounded-xl px-4 py-2 text-xs font-semibold text-gray-600 outline-none"
                >
                  <option value="">All Roles</option>
                  <option value="user">Customer</option>
                  <option value="owner">Shop Owner</option>
                  <option value="deliveryBoy">Delivery Partner</option>
                  <option value="superAdmin">Super Admin</option>
                </select>
              </div>

              <div className="bg-white border border-gray-200 rounded-2xl overflow-hidden shadow-xs">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="bg-gray-50 border-b border-gray-200 text-gray-400 font-bold uppercase tracking-wider">
                        <th className="py-3.5 px-5">User</th>
                        <th className="py-3.5 px-5">Phone</th>
                        <th className="py-3.5 px-5">Role</th>
                        <th className="py-3.5 px-5">Status</th>
                        <th className="py-3.5 px-5 text-center">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {usersData.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="py-10 text-center text-gray-400">
                            No matching users found.
                          </td>
                        </tr>
                      ) : (
                        usersData.map((u) => {
                          const isProtected = u.role === "superAdmin";
                          return (
                            <tr key={u._id} className="border-b border-gray-100 hover:bg-gray-50/50 font-medium text-gray-700">
                              <td className="py-3.5 px-5">
                                <p className="font-bold text-gray-900">{u.fullName}</p>
                                <p className="text-[10px] font-mono text-gray-400">{u.email}</p>
                              </td>
                              <td className="py-3.5 px-5">{u.mobile}</td>
                              <td className="py-3.5 px-5">
                                <span
                                  className={`px-2 py-0.5 text-[10px] font-bold rounded-full capitalize border ${
                                    isProtected
                                      ? "bg-red-50 text-red-600 border-red-200"
                                      : u.role === "owner"
                                      ? "bg-blue-50 text-blue-600 border-blue-200"
                                      : u.role === "deliveryBoy"
                                      ? "bg-teal-50 text-teal-600 border-teal-200"
                                      : "bg-gray-50 text-gray-500 border-gray-200"
                                  }`}
                                >
                                  {u.role}
                                </span>
                              </td>
                              <td className="py-3.5 px-5">
                                <span
                                  className={`px-2 py-0.5 text-[10px] font-bold rounded-full capitalize ${
                                    u.status === "suspended"
                                      ? "bg-red-50 text-red-600"
                                      : "bg-emerald-50 text-emerald-700"
                                  }`}
                                >
                                  {u.status || "active"}
                                </span>
                              </td>
                              <td className="py-3.5 px-5 text-center">
                                <div className="flex items-center justify-center gap-1.5">
                                  <button
                                    onClick={() => setInspectUserId(u._id)}
                                    className="bg-slate-900 hover:bg-slate-800 text-white text-[10px] font-bold px-3 py-1.5 rounded-lg cursor-pointer"
                                  >
                                    Details
                                  </button>
                                  <button
                                    onClick={() => handleEditUserClick(u)}
                                    className="bg-orange-500 hover:bg-orange-600 text-white text-[10px] font-bold px-3 py-1.5 rounded-lg cursor-pointer"
                                  >
                                    Edit
                                  </button>
                                  {!isProtected && (
                                    <>
                                      <button
                                        onClick={() => handleSuspendToggle(u)}
                                        className={`text-[10px] font-bold px-3 py-1.5 rounded-lg border cursor-pointer ${
                                          u.status === "suspended"
                                            ? "bg-emerald-50 border-emerald-200 text-emerald-700"
                                            : "bg-red-50 border-red-200 text-red-600"
                                        }`}
                                      >
                                        {u.status === "suspended" ? "Activate" : "Suspend"}
                                      </button>
                                      <button
                                        onClick={() => handleDeleteUser(u._id)}
                                        className="bg-gray-100 hover:bg-red-500 hover:text-white text-gray-600 text-[10px] font-bold px-3 py-1.5 rounded-lg cursor-pointer"
                                      >
                                        Delete
                                      </button>
                                    </>
                                  )}
                                </div>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>

                <div className="p-4 bg-gray-50 border-t border-gray-200 flex items-center justify-between">
                  <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">
                    Page {usersPage} of {usersTotalPages}
                  </span>
                  <div className="flex gap-2">
                    <button
                      disabled={usersPage <= 1}
                      onClick={() => setUsersPage((p) => Math.max(1, p - 1))}
                      className="px-4 py-1.5 bg-white border border-gray-200 rounded-xl text-xs font-bold disabled:opacity-50 cursor-pointer"
                    >
                      Prev
                    </button>
                    <button
                      disabled={usersPage >= usersTotalPages}
                      onClick={() => setUsersPage((p) => Math.min(usersTotalPages, p + 1))}
                      className="px-4 py-1.5 bg-white border border-gray-200 rounded-xl text-xs font-bold disabled:opacity-50 cursor-pointer"
                    >
                      Next
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* AUDIT LOGS */}
          {activeTab === "logs" && (
            <div className="space-y-5">
              {/* Role Filter Pills */}
              <div className="flex flex-wrap gap-2">
                {[
                  { id: "", label: "All Activities" },
                  { id: "user", label: "Customers" },
                  { id: "owner", label: "Shop Owners" },
                  { id: "deliveryBoy", label: "Delivery Boys" },
                  { id: "superAdmin", label: "Admin" },
                ].map((r) => (
                  <button
                    key={r.id || "all"}
                    onClick={() => {
                      setLogsRole(r.id);
                      setLogsPage(1);
                    }}
                    className={`px-4 py-2 rounded-xl text-xs font-bold border transition cursor-pointer ${
                      logsRole === r.id
                        ? "bg-orange-500 text-white border-orange-500 shadow-xs"
                        : "bg-white text-gray-600 border-gray-200 hover:bg-gray-50"
                    }`}
                  >
                    {r.label}
                  </button>
                ))}
              </div>

              <div className="bg-white border border-gray-200 rounded-2xl p-4 shadow-xs flex flex-col xl:flex-row justify-between items-start xl:items-center gap-3">
                <div className="flex gap-2 w-full xl:w-auto">
                  <div className="relative flex-1 sm:w-64">
                    <MdOutlineSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-lg" />
                    <input
                      type="text"
                      placeholder="Search user, email, action..."
                      value={logsSearch}
                      onChange={(e) => setLogsSearch(e.target.value)}
                      className="w-full bg-gray-50 border border-gray-200 rounded-xl pl-10 pr-4 py-2 text-xs focus:outline-none focus:border-orange-500"
                    />
                  </div>
                  <button
                    onClick={() => {
                      setLogsPage(1);
                      fetchActivityLogs(1);
                    }}
                    className="bg-orange-500 hover:bg-orange-600 text-white text-xs font-bold px-4 py-2 rounded-xl cursor-pointer"
                  >
                    Search
                  </button>
                </div>

                <div className="flex flex-wrap gap-2 w-full xl:w-auto">
                  <select
                    value={logsType}
                    onChange={(e) => { setLogsType(e.target.value); setLogsPage(1); }}
                    className="bg-white border border-gray-200 rounded-xl px-3 py-2 text-xs text-gray-600 outline-none"
                  >
                    <option value="">All Types</option>
                    <option value="Authentication">Authentication</option>
                    <option value="Orders">Orders</option>
                    <option value="Payments">Payments</option>
                    <option value="Delivery">Delivery</option>
                    <option value="Shops">Shops</option>
                    <option value="Food">Food</option>
                    <option value="Admin">Admin</option>
                  </select>
                  <select
                    value={logsStatus}
                    onChange={(e) => { setLogsStatus(e.target.value); setLogsPage(1); }}
                    className="bg-white border border-gray-200 rounded-xl px-3 py-2 text-xs text-gray-600 outline-none"
                  >
                    <option value="">All Statuses</option>
                    <option value="success">Success</option>
                    <option value="failed">Failed</option>
                    <option value="warning">Warning</option>
                    <option value="info">Info</option>
                    <option value="neutral">Neutral</option>
                  </select>
                  <input
                    type="date"
                    value={logsStartDate}
                    onChange={(e) => { setLogsStartDate(e.target.value); setLogsPage(1); }}
                    className="bg-gray-50 border border-gray-200 rounded-xl px-3 py-1.5 text-xs text-gray-600"
                  />
                  <input
                    type="date"
                    value={logsEndDate}
                    onChange={(e) => { setLogsEndDate(e.target.value); setLogsPage(1); }}
                    className="bg-gray-50 border border-gray-200 rounded-xl px-3 py-1.5 text-xs text-gray-600"
                  />
                  <button
                    onClick={handleExportCSV}
                    className="bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold px-4 py-2 rounded-xl cursor-pointer"
                  >
                    Export CSV
                  </button>
                </div>
              </div>

              <div className="bg-white border border-gray-200 rounded-2xl p-6 shadow-xs space-y-5">
                {logsData.length === 0 ? (
                  <p className="text-xs text-gray-400 py-8 text-center">No matching activity logs found.</p>
                ) : (
                  <div className="relative pl-6 border-l border-gray-200 space-y-6">
                    {logsData.map((log) => {
                      const badge =
                        log.status === "success"
                          ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                          : log.status === "failed"
                          ? "bg-red-50 text-red-600 border-red-200"
                          : log.status === "warning"
                          ? "bg-amber-50 text-amber-700 border-amber-200"
                          : log.status === "info"
                          ? "bg-blue-50 text-blue-700 border-blue-200"
                          : "bg-gray-50 text-gray-600 border-gray-200";
                      return (
                        <div key={log._id} className="relative text-xs">
                          <div className="absolute -left-[31px] top-1 bg-white border border-gray-300 rounded-full w-3.5 h-3.5 flex items-center justify-center">
                            <div className="w-1.5 h-1.5 rounded-full bg-orange-500" />
                          </div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-extrabold text-gray-900">{log.userName}</span>
                            <span className="text-[10px] font-mono text-gray-400">{log.email}</span>
                            <span className="text-[9px] bg-gray-100 text-gray-600 px-2 py-0.5 rounded-full font-bold uppercase">
                              {log.userRole}
                            </span>
                            <span className="ml-auto text-[10px] text-gray-400 font-bold">
                              {new Date(log.createdAt).toLocaleString()}
                            </span>
                          </div>
                          <p className="text-gray-600 mt-1 font-medium">{log.description}</p>
                          <div className="flex flex-wrap items-center gap-3 mt-1.5 text-[10px] text-gray-400">
                            <span>Action: <strong className="text-gray-700">{log.action}</strong></span>
                            <span>Module: <strong className="text-gray-700">{log.activityType}</strong></span>
                            {log.ipAddress && <span>IP: <strong className="font-mono text-gray-700">{log.ipAddress}</strong></span>}
                            <span className={`px-2 py-0.5 rounded-full border font-extrabold uppercase text-[9px] ${badge}`}>
                              {log.status}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {logsTotalPages > 1 && (
                  <div className="pt-4 border-t border-gray-100 flex items-center justify-between">
                    <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">
                      Page {logsPage} of {logsTotalPages}
                    </span>
                    <div className="flex gap-2">
                      <button
                        disabled={logsPage <= 1}
                        onClick={() => setLogsPage((p) => Math.max(1, p - 1))}
                        className="px-4 py-1.5 bg-white border border-gray-200 rounded-xl text-xs font-bold disabled:opacity-50 cursor-pointer"
                      >
                        Prev
                      </button>
                      <button
                        disabled={logsPage >= logsTotalPages}
                        onClick={() => setLogsPage((p) => Math.min(logsTotalPages, p + 1))}
                        className="px-4 py-1.5 bg-white border border-gray-200 rounded-xl text-xs font-bold disabled:opacity-50 cursor-pointer"
                      >
                        Next
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* PROFILE */}
          {activeTab === "profile" && (
            <div className="bg-white border border-gray-200 rounded-2xl p-7 max-w-xl shadow-xs space-y-5">
              <div>
                <h3 className="text-base font-extrabold text-gray-900">Super Admin Account</h3>
                <p className="text-xs text-gray-400 mt-1">Primary owner and administrator credentials for Rebite.</p>
              </div>
              <div className="space-y-4 text-xs font-medium">
                <div>
                  <label className="block text-gray-400 mb-1">Full Name</label>
                  <input type="text" readOnly value={userData?.fullName || ""} className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 text-gray-800 outline-none" />
                </div>
                <div>
                  <label className="block text-gray-400 mb-1">Admin Email</label>
                  <input type="email" readOnly value={userData?.email || ""} className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 text-gray-800 outline-none font-mono" />
                </div>
                <div>
                  <label className="block text-gray-400 mb-1">Mobile</label>
                  <input type="text" readOnly value={userData?.mobile || ""} className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 text-gray-800 outline-none" />
                </div>
                <span className="inline-block bg-orange-50 text-orange-600 border border-orange-200 px-3 py-1 rounded-full font-extrabold uppercase text-[10px]">
                  Super Admin
                </span>
              </div>
            </div>
          )}

          {/* SETTINGS */}
          {activeTab === "settings" && (
            <div className="bg-white border border-gray-200 rounded-2xl p-7 max-w-xl shadow-xs space-y-5">
              <div>
                <h3 className="text-base font-extrabold text-gray-900">Platform Configuration</h3>
                <p className="text-xs text-gray-400 mt-1">Saved directly to MongoDB and applied live across checkout & payments.</p>
              </div>
              <form onSubmit={handleSaveSettings} className="space-y-4 text-xs font-medium">
                <div>
                  <label className="block text-gray-700 font-bold mb-1">Platform Name</label>
                  <input type="text" required value={settingsForm.platformName} onChange={(e) => setSettingsForm({ ...settingsForm, platformName: e.target.value })} className="w-full border border-gray-200 focus:border-orange-500 rounded-xl px-4 py-2.5 outline-none" />
                </div>
                <div>
                  <label className="block text-gray-700 font-bold mb-1">Platform UPI ID</label>
                  <input type="text" required value={settingsForm.upiId} onChange={(e) => setSettingsForm({ ...settingsForm, upiId: e.target.value })} className="w-full border border-gray-200 focus:border-orange-500 rounded-xl px-4 py-2.5 outline-none font-mono" />
                </div>
                <div>
                  <label className="block text-gray-700 font-bold mb-1">Custom UPI QR Code URL (optional)</label>
                  <input type="url" value={settingsForm.upiQrCodeUrl} onChange={(e) => setSettingsForm({ ...settingsForm, upiQrCodeUrl: e.target.value })} placeholder="https://..." className="w-full border border-gray-200 focus:border-orange-500 rounded-xl px-4 py-2.5 outline-none" />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-gray-700 font-bold mb-1">Delivery Fee (₹)</label>
                    <input type="number" min="0" value={settingsForm.deliveryFee} onChange={(e) => setSettingsForm({ ...settingsForm, deliveryFee: e.target.value })} className="w-full border border-gray-200 focus:border-orange-500 rounded-xl px-4 py-2.5 outline-none" />
                  </div>
                  <div>
                    <label className="block text-gray-700 font-bold mb-1">Free Delivery Above (₹)</label>
                    <input type="number" min="0" value={settingsForm.freeDeliveryThreshold} onChange={(e) => setSettingsForm({ ...settingsForm, freeDeliveryThreshold: e.target.value })} className="w-full border border-gray-200 focus:border-orange-500 rounded-xl px-4 py-2.5 outline-none" />
                  </div>
                  <div>
                    <label className="block text-gray-700 font-bold mb-1">Platform Commission (%)</label>
                    <input type="number" min="0" max="50" step="0.5" value={settingsForm.commissionPercent} onChange={(e) => setSettingsForm({ ...settingsForm, commissionPercent: Number(e.target.value) })} className="w-full border border-gray-200 focus:border-orange-500 rounded-xl px-4 py-2.5 outline-none" />
                  </div>
                </div>
                <div className="border-t border-gray-100 pt-4 space-y-3">
                  <p className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-700">
                    Food Safety & Auto-Cutoff Policy
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-gray-700 font-bold mb-1">Auto-Cutoff Before Expiry (Min)</label>
                      <input
                        type="number"
                        min="0"
                        max="360"
                        value={settingsForm.defaultCutoffMinutes}
                        onChange={(e) => setSettingsForm({ ...settingsForm, defaultCutoffMinutes: Number(e.target.value) })}
                        className="w-full border border-gray-200 focus:border-emerald-500 rounded-xl px-4 py-2.5 outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-gray-700 font-bold mb-1">Min Life Required to List (Min)</label>
                      <input
                        type="number"
                        min="15"
                        max="360"
                        value={settingsForm.minRemainingMinutesToList}
                        onChange={(e) => setSettingsForm({ ...settingsForm, minRemainingMinutesToList: Number(e.target.value) })}
                        className="w-full border border-gray-200 focus:border-emerald-500 rounded-xl px-4 py-2.5 outline-none"
                      />
                    </div>
                  </div>
                  <label className="flex items-center gap-2 text-gray-700 font-bold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(settingsForm.requireFoodSafetyChecklist)}
                      onChange={(e) => setSettingsForm({ ...settingsForm, requireFoodSafetyChecklist: e.target.checked })}
                      className="w-4 h-4 accent-emerald-600"
                    />
                    Require 4-point food-safety checklist on every new listing
                  </label>
                </div>
                <div>
                  <label className="block text-gray-700 font-bold mb-1">Support Email</label>
                  <input type="email" required value={settingsForm.supportEmail} onChange={(e) => setSettingsForm({ ...settingsForm, supportEmail: e.target.value })} className="w-full border border-gray-200 focus:border-orange-500 rounded-xl px-4 py-2.5 outline-none" />
                </div>
                {settingsStatus.message && (
                  <p className={`font-bold ${settingsStatus.type === "error" ? "text-red-600" : "text-emerald-600"}`}>
                    {settingsStatus.message}
                  </p>
                )}
                <button type="submit" disabled={settingsSaving} className="bg-orange-500 hover:bg-orange-600 disabled:opacity-60 text-white font-bold px-6 py-2.5 rounded-xl cursor-pointer">
                  {settingsSaving ? "Saving..." : "Save Configuration"}
                </button>
              </form>
            </div>
          )}
        </div>
      </main>

      {/* MODALS */}
      <EditUserModal
        selectedUser={selectedUser}
        editUserForm={editUserForm}
        setEditUserForm={setEditUserForm}
        onClose={() => setSelectedUser(null)}
        onSave={handleSaveUser}
      />
      <ShopItemsModal
        selectedShop={selectedShop}
        onClose={() => setSelectedShop(null)}
        onDeleteItem={handleDeleteItem}
      />
      <OrderDetailsModal
        selectedOrder={selectedOrder}
        onClose={() => setSelectedOrder(null)}
        onOverrideStatus={handleOverrideOrderStatus}
      />
      <ScreenshotModal
        screenshotZoom={screenshotZoom}
        onClose={() => setScreenshotZoom(null)}
        onVerifyPayment={handleVerifyPayment}
      />
      <UserActivityModal
        userId={inspectUserId}
        onClose={() => setInspectUserId(null)}
      />
    </div>
  );
}

export default AdminDashboard;
