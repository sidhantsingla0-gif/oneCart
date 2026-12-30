import React, { useCallback, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import Tittle from "../component/Tittle";
import CartTotal from "../component/cartTotal";
import razorpay from "../assets/Razorpay.png"
import { shopDataContext } from "../context/ShopContext.jsx";
import { userDataContext } from "../context/UserContext.jsx";
import axios from "../config/axios"
import { toast } from 'react-toastify';

function PlaceOrder() {
    let [method, setMethod] = React.useState("cod")
    let [isLoading, setIsLoading] = React.useState(false)
    let [selectedAddressId, setSelectedAddressId] = React.useState("")
    let [saveNewAddress, setSaveNewAddress] = React.useState(false)
    const hasInitializedRef = useRef(false)
    let navigate = useNavigate()
    const { cartItems,setCartItems,getCartAmount, delivery_fee, products, refreshProducts } = React.useContext(shopDataContext);
    const { userData, setUserData } = React.useContext(userDataContext);
    let [formData, setFormData] = React.useState({
        firstName: "",
        lastName: "",
        email: "",
        street: "",
        city: "",
        state: "",
        pinCode: "",
        country: "India",
        phoneNumber: ""
    })

    const applySavedAddress = useCallback((addr) => {
        setSelectedAddressId(addr._id)
        setSaveNewAddress(false)
        setFormData({
            firstName: addr.firstName || "",
            lastName: addr.lastName || "",
            email: addr.email || userData?.email || "",
            street: addr.street || "",
            city: addr.city || "",
            state: addr.state || "",
            pinCode: addr.pinCode || "",
            country: addr.country || "India",
            phoneNumber: addr.phoneNumber || ""
        })
    }, [userData?.email])

    useEffect(() => {
        if (!userData || hasInitializedRef.current) return
        hasInitializedRef.current = true

        const saved = userData.addresses || []
        if (saved.length > 0) {
            const defaultAddr = saved.find((a) => a.isDefault) || saved[0]
            applySavedAddress(defaultAddr)
        } else {
            const nameParts = (userData.name || "").trim().split(/\s+/)
            setSaveNewAddress(true)
            setFormData((prev) => ({
                ...prev,
                firstName: prev.firstName || nameParts[0] || "",
                lastName: prev.lastName || nameParts.slice(1).join(" ") || "",
                email: userData.email || prev.email,
                phoneNumber: userData.phone || prev.phoneNumber
            }))
        }
    }, [userData, applySavedAddress])

    const onChangeHandler = (e) => {
        const { name, value } = e.target;
        if (selectedAddressId) {
            setSelectedAddressId("")
        }
        if (name === "phoneNumber") {
            setFormData(data => ({ ...data, phoneNumber: value.replace(/\D/g, "").slice(0, 10) }))
            return
        }
        if (name === "pinCode") {
            setFormData(data => ({ ...data, pinCode: value.replace(/\D/g, "").slice(0, 6) }))
            return
        }
        setFormData(data => ({ ...data, [name]: value }))
    }

    const persistAddressIfRequested = async () => {
        if (!saveNewAddress || selectedAddressId) return
        try {
            const res = await axios.post('/api/user/addresses', formData)
            if (res.data?.user) {
                setUserData(res.data.user)
            }
        } catch (err) {
            console.warn("Could not save address to profile:", err.message)
        }
    }

    const initPay = (order) => {
        if (!order || !order.amount || !order.currency || !order.id) {
          console.error('Invalid Razorpay order object:', order);
          return;
        }

        const options = {
          key: import.meta.env.VITE_RAZORPAY_KEY_ID,
          amount: order.amount * 100,
          currency: order.currency.toUpperCase(),
          name: "Order Payment",
          description: "Order Payment",
          order_id: order.id,
          handler: async (response) => {
            console.log(response)
            // Here, send the response to backend to verify payment
            try {
              const { data } = await axios.post('/api/order/verifyrazorpay', response);
              if (data.success) {
                await persistAddressIfRequested();
                setCartItems({});
                await refreshProducts();
                toast.success("Payment successful!")
                navigate('/order');
              } else {
                toast.error(data.message || 'Payment verification failed');
              }
            } catch (err) {
              console.error('Payment verification error:', err);
              toast.error('Payment verification failed');
            }
          }
        }
        const rzp = new window.Razorpay(options);
        rzp.open();
    }

   const onSubmitHandler = async (e) => {
  e.preventDefault();
  setIsLoading(true)
  console.log(formData);
  try {
    let orderItems = [];

    for (const items in cartItems) {   // ✅ fixed: cartItems
      for (const item in cartItems[items]) {
        if (cartItems[items][item] > 0) {
          const itemInfo = structuredClone(
            products.find((product) => product._id === items)
          );

          if (itemInfo) {
            itemInfo.size = item;
            itemInfo.quantity = cartItems[items][item];
            orderItems.push(itemInfo);
          }
        }
      }
    }
    let orderData = {
        address : formData,
        items : orderItems,
        amount : getCartAmount() + delivery_fee,
    }
    console.log(orderData);

    switch (method) {
        case "cod": {
            const result = await axios.post('/api/order/placeorder', orderData);
            console.log(result.data);
            if(result.data) {
                await persistAddressIfRequested();
                setCartItems({});
                await refreshProducts();
                toast.success("Order placed successfully!")
                navigate('/order')
            }else{
                toast.error(result.data.message || "Order failed")
            }
            break;
        }
        case "razorpay": {
            const resultRazorpay = await axios.post('/api/order/razorpay', orderData);
            initPay(resultRazorpay.data.order);
            break;
        }

             default:
        break;
    } 
   
  } catch (err) {
    console.error(err);
    toast.error(err.response?.data?.message || "Order failed")
  } finally {
    setIsLoading(false)
  }
};

  return (
    <div className="w-full min-h-screen flex flex-col items-center justify-center bg-gradient-to-r from-[#141414] to-[#0c2025] text-white relative md:flex-row">
     <div className="lg:w-[50%] w-[100%] h-[100%] flex items-center justify-center lg:mt-[0px] mt-[90px]">
        <form onSubmit={onSubmitHandler} className="lg:w-[70%] w-[95%] lg:h-[70%] h-[100%]">
            <div className="py-2.5">
                <Tittle text1={'DELIVERY'} text2={'INFORMATION'} />
            </div>

            {(userData?.addresses || []).length > 0 && (
              <div className="px-[10px] mb-4">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs uppercase tracking-wider text-cyan-300 font-semibold">
                    Saved Addresses
                  </span>
                  <button
                    type="button"
                    onClick={() => navigate("/account")}
                    className="text-xs text-gray-400 hover:text-white underline cursor-pointer"
                  >
                    Manage in Account
                  </button>
                </div>
                <div className="flex flex-wrap gap-2">
                  {userData.addresses.map((addr) => (
                    <button
                      key={addr._id}
                      type="button"
                      onClick={() => applySavedAddress(addr)}
                      className={`text-left px-3 py-2 rounded-lg border text-xs transition cursor-pointer ${
                        selectedAddressId === addr._id
                          ? "bg-cyan-500/20 border-cyan-400 text-white"
                          : "bg-slate-800/80 border-slate-600 text-gray-300 hover:border-slate-400"
                      }`}
                    >
                      <div className="font-semibold">
                        {addr.label || "Home"} {addr.isDefault ? "• Default" : ""}
                      </div>
                      <div className="text-gray-400 truncate max-w-[180px]">
                        {addr.street}, {addr.city}
                      </div>
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => {
                      const nameParts = (userData?.name || "").trim().split(/\s+/)
                      setSelectedAddressId("")
                      setSaveNewAddress(true)
                      setFormData({
                        firstName: nameParts[0] || "",
                        lastName: nameParts.slice(1).join(" ") || "",
                        email: userData?.email || "",
                        street: "",
                        city: "",
                        state: "",
                        pinCode: "",
                        country: "India",
                        phoneNumber: userData?.phone || ""
                      })
                    }}
                    className={`px-3 py-2 rounded-lg border text-xs transition cursor-pointer ${
                      !selectedAddressId
                        ? "bg-white text-black border-white font-semibold"
                        : "bg-slate-800/80 border-slate-600 text-gray-300 hover:border-slate-400"
                    }`}
                  >
                    + Use New Address
                  </button>
                </div>
              </div>
            )}

             <div className="w-[100%] h-[70px] flex items-center justify-between px-[10px]">
          <input
            type="text"
            placeholder="First name"
            className="w-[48%] h-[50px] rounded-md bg-slate-700 placeholder:text-[white] text-[18px] px-[20px] shadow-sm shadow-[#343434]"
            required onChange={onChangeHandler} name="firstName" value={formData.firstName}
          />
          <input
            type="text"
            placeholder="Last name"
            className="w-[48%] h-[50px] rounded-md bg-slate-700 shadow-sm shadow-[#343434] placeholder:text-[white] text-[18px] px-[20px]"
            required onChange={onChangeHandler} name="lastName" value={formData.lastName}
          />
        </div>
        <div className="w-[100%] h-[70px] flex items-center justify-between px-[10px]">
          <input
            type="email"
            placeholder="Email Address"
            className="w-[100%] h-[50px] rounded-md bg-slate-700 placeholder:text-[white] text-[18px] px-[20px] shadow-sm shadow-[#343434]"
            required onChange={onChangeHandler} name="email" value={formData.email}
          />
        </div>
        <div className="w-[100%] h-[70px] flex items-center justify-between px-[10px]">
          <input
            type="text"
            placeholder="Street"
            className="w-[100%] h-[50px] rounded-md bg-slate-700 placeholder:text-[white] text-[18px] px-[20px] shadow-sm shadow-[#343434]"
            required onChange={onChangeHandler} name="street" value={formData.street}
          />
        </div>
        <div className="w-[100%] h-[70px] flex items-center justify-between px-[10px]">
          <input
            type="text"
            placeholder="City"
            className="w-[48%] h-[50px] rounded-md bg-slate-700 placeholder:text-[white] text-[18px] px-[20px] shadow-sm shadow-[#343434]"
            required onChange={onChangeHandler} name="city" value={formData.city}
          />
          <input
            type="text"
            placeholder="State"
            className="w-[48%] h-[50px] rounded-md bg-slate-700 shadow-sm shadow-[#343434] placeholder:text-[white] text-[18px] px-[20px]"
            required onChange={onChangeHandler} name="state" value={formData.state}
          />
        </div>
        <div className="w-[100%] h-[70px] flex items-center justify-between px-[10px]">
          <input
            type="text"
            inputMode="numeric"
            maxLength={6}
            placeholder="PinCode"
            className="w-[48%] h-[50px] rounded-md bg-slate-700 placeholder:text-[white] text-[18px] px-[20px] shadow-sm shadow-[#343434]"
            required onChange={onChangeHandler} name="pinCode" value={formData.pinCode}
          />
            <input
            type="text"
            placeholder="Country"
            className="w-[48%] h-[50px] rounded-md bg-slate-700 shadow-sm shadow-[#343434] placeholder:text-[white] text-[18px] px-[20px]"
            required onChange={onChangeHandler} name="country" value={formData.country}
          />
        </div>
        <div className="w-[100%] h-[70px] flex items-center justify-between px-[10px]">
          <input
            type="tel"
            inputMode="numeric"
            maxLength={10}
            placeholder="Phone Number"
            className="w-[100%] h-[50px] rounded-md bg-slate-700 placeholder:text-[white] text-[18px] px-[20px] shadow-sm shadow-[#343434]"
            required onChange={onChangeHandler} name="phoneNumber" value={formData.phoneNumber}
          />
        </div>
        {!selectedAddressId && (
          <label className="flex items-center gap-2 px-[10px] mt-1 text-sm text-gray-300 cursor-pointer">
            <input
              type="checkbox"
              checked={saveNewAddress}
              onChange={(e) => setSaveNewAddress(e.target.checked)}
              className="accent-cyan-400"
            />
            Save this address to my account for future orders
          </label>
        )}
       <div className="w-full flex justify-center mt-[20px]">
  <button 
    type="submit"
    className="text-[18px] active:bg-slate-500 cursor-pointer bg-[#3bceea48] 
               py-[10px] px-[50px] rounded-2xl text-white flex items-center 
               justify-center gap-[20px] border-[1px] border-[#808084a9]"
    disabled={isLoading}
  >
    {isLoading ? <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white"></div> : "PLACE ORDER"}
  </button>
</div>
      </form>
     </div>
     <div className='lg:w-[50%] w-[100%] min-h-[100vh] flex items-center justify-center gap-[30px]'>
  <div className='lg:w-[70%] w-[90%] lg:h-[70%] h-[100%] flex items-center justify-center gap-[10px] flex-col'>
    <CartTotal/>
     <div className="py-2.5">
                <Tittle text1={'PAYMENT '} text2={'METHOD'} />
            </div>
            <div className="w-[100%] h-[30vh] lg:h-[100px] flex items-start mt-[20px] lg:mt-[0px] justify-center gap-[50px]">

  <button
    onClick={() => setMethod('razorpay')}
    className={`w-[150px] h-[50px] rounded-sm ${
      method === 'razorpay'
        ? 'border-[5px] border-blue-900 rounded-sm'
        : ''
    }`}
  >
    <img
      src={razorpay}
      className="w-[100%] h-[100%] object-fill rounded-sm"
      alt=""
    />
  </button>

  <button
    onClick={() => setMethod('cod')}
    className={`w-[200px] h-[50px] bg-gradient-to-r from-[#95b3f8] to-white text-[14px] px-[20px] rounded-sm text-[#332f6f] font-bold ${
      method === 'cod'
        ? 'border-[5px] border-blue-900 rounded-sm'
        : ''
    }`}
  >
    CASH ON DELIVERY
  </button>

</div>
  </div>
</div>

     </div>
  );
}

export default PlaceOrder;
