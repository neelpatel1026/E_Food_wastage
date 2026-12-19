import { createSlice } from "@reduxjs/toolkit";

const loadCartFromStorage = () => {
  try {
    const raw = localStorage.getItem("rebite_cart");
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

const calcTotal = (items) =>
  Number(
    items
      .reduce((sum, i) => sum + Number(i.finalPrice ?? i.price ?? 0) * Number(i.quantity || 1), 0)
      .toFixed(2)
  );

const persistCart = (items) => {
  try {
    localStorage.setItem("rebite_cart", JSON.stringify(items));
  } catch {
    // ignore quota errors
  }
};

const initialCart = loadCartFromStorage();

const applyStatusUpdate = (myOrders, { orderId, shopId, status }) => {
  const order = myOrders.find((o) => String(o._id) === String(orderId));
  if (!order || !order.shopOrders) return;

  if (Array.isArray(order.shopOrders)) {
    const shopOrder = order.shopOrders.find((so) => {
      const id = so.shop && typeof so.shop === "object" ? so.shop._id : so.shop;
      return String(id) === String(shopId);
    });
    if (shopOrder) shopOrder.status = status;
  } else {
    const id =
      order.shopOrders.shop && typeof order.shopOrders.shop === "object"
        ? order.shopOrders.shop._id
        : order.shopOrders.shop;
    if (String(id) === String(shopId)) {
      order.shopOrders.status = status;
    }
  }
};

const userSlice = createSlice({
  name: "user",
  initialState: {
    userData: null,
    isLoading: true,
    currentCity: null,
    currentState: null,
    currentAddress: null,
    shopInMyCity: null,
    itemsInMyCity: null,
    cartItems: initialCart,
    totalAmount: calcTotal(initialCart),
    myOrders: [],
    searchItems: null,
    socket: null,
  },
  reducers: {
    setUserData: (state, action) => {
      state.userData = action.payload;
      state.isLoading = false;
    },
    setCurrentCity: (state, action) => {
      state.currentCity = action.payload;
    },
    setCurrentState: (state, action) => {
      state.currentState = action.payload;
    },
    setCurrentAddress: (state, action) => {
      state.currentAddress = action.payload;
    },
    setShopsInMyCity: (state, action) => {
      state.shopInMyCity = action.payload;
    },
    setItemsInMyCity: (state, action) => {
      state.itemsInMyCity = action.payload;
    },
    setSocket: (state, action) => {
      state.socket = action.payload;
    },
    addToCart: (state, action) => {
      const cartItem = action.payload;
      const existingItem = state.cartItems.find((i) => i._id === cartItem._id);

      if (existingItem) {
        if (existingItem.quantity < existingItem.stock) {
          existingItem.quantity += 1;
        }
      } else {
        state.cartItems.push({ ...cartItem, quantity: 1 });
      }

      state.totalAmount = calcTotal(state.cartItems);
      persistCart(state.cartItems);
    },
    setTotalAmount: (state, action) => {
      state.totalAmount = action.payload;
    },
    updateQuantity: (state, action) => {
      const { id, quantity } = action.payload;
      const item = state.cartItems.find((i) => i._id === id);
      if (item && quantity >= 1 && quantity <= (item.stock ?? quantity)) {
        item.quantity = quantity;
      }
      state.totalAmount = calcTotal(state.cartItems);
      persistCart(state.cartItems);
    },
    removeCartItem: (state, action) => {
      state.cartItems = state.cartItems.filter((i) => i._id !== action.payload);
      state.totalAmount = calcTotal(state.cartItems);
      persistCart(state.cartItems);
    },
    clearCart: (state) => {
      state.cartItems = [];
      state.totalAmount = 0;
      persistCart([]);
    },
    setMyOrders: (state, action) => {
      state.myOrders = action.payload;
    },
    addMyOrder: (state, action) => {
      const incoming = action.payload;
      if (!incoming?._id) return;
      const exists = state.myOrders.some((o) => String(o._id) === String(incoming._id));
      if (!exists) {
        state.myOrders = [incoming, ...state.myOrders];
      }
    },
    updateOrderStatus: (state, action) => {
      applyStatusUpdate(state.myOrders, action.payload);
    },
    updateRealtimeOrderStatus: (state, action) => {
      applyStatusUpdate(state.myOrders, action.payload);
    },
    setSearchItems: (state, action) => {
      state.searchItems = action.payload;
    },
  },
});

export const {
  setUserData,
  setCurrentAddress,
  setCurrentCity,
  setCurrentState,
  setShopsInMyCity,
  setItemsInMyCity,
  addToCart,
  updateQuantity,
  removeCartItem,
  clearCart,
  setMyOrders,
  addMyOrder,
  updateOrderStatus,
  setSearchItems,
  setTotalAmount,
  setSocket,
  updateRealtimeOrderStatus,
} = userSlice.actions;

export default userSlice.reducer;