import React, { useCallback, useContext, useEffect, useState } from 'react'
import Nav from '../component/Nav'
import Sidebar from '../component/Sidebar'
import { authDataContext } from '../context/AuthContext'
import axios from 'axios'
import { toast } from 'react-toastify'

function Home() {
  const [totalProducts, setTotalProducts] = useState(0);
  const [totalOrders, setTotalOrders] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const { serverUrl } = useContext(authDataContext);

  const fetchCounts = useCallback(async (showToast = false) => {
    setRefreshing(true);
    try {
      const [products, orders] = await Promise.all([
        axios.get(`${serverUrl}/api/product/list`, { withCredentials: true }),
        axios.post(`${serverUrl}/api/order/list`, {}, { withCredentials: true }),
      ]);
      setTotalProducts(Array.isArray(products.data) ? products.data.length : 0);
      setTotalOrders(Array.isArray(orders.data) ? orders.data.length : 0);
      if (showToast) {
        toast.success("Dashboard stats refreshed");
      }
    } catch (err) {
      console.error("Failed to fetch counts", err);
      if (showToast) {
        toast.error(err.response?.data?.message || "Failed to refresh stats");
      }
    } finally {
      setRefreshing(false);
    }
  }, [serverUrl]);

  useEffect(() => {
    fetchCounts(false);
  }, [fetchCounts]);

  return (
    <div className='w-[100vw] min-h-[100vh] bg-gradient-to-r from-[#141414] to-[#0c2025] text-[white] relative'>
      <Nav />
      <Sidebar />
      <div className="lg:ml-[20%] ml-[20%] mr-[5%] flex items-start justify-start flex-col gap-[30px] pt-[100px] pb-[50px] relative z-0">
        <div className="w-full flex flex-wrap items-center justify-between gap-4">
          <h1 className="text-[28px] md:text-[35px] text-[#afe2f2]">OneCart Admin Panel</h1>
          <button
            type="button"
            disabled={refreshing}
            onClick={() => fetchCounts(true)}
            className="px-4 py-2 rounded-lg bg-[#030e11] hover:bg-slate-800 border border-[#969595] text-sm text-[#afe2f2] cursor-pointer disabled:opacity-60 transition"
          >
            {refreshing ? "Refreshing..." : "Refresh Stats"}
          </button>
        </div>
        <div className="flex items-center justify-start gap-[50px] flex-col md:flex-row w-full">
          <div className="text-[#dcfafd] w-[400px] max-w-[90%] h-[200px] bg-[#0000002e] flex items-center justify-center flex-col gap-[20px] rounded-lg shadow-sm shadow-black backdrop-blur-lg md:text-[25px] text-[20px] border-[1px] border-[#969595]">
            Total No. of Products : <span className='px-[20px] py-[10px] bg-[#030e11] rounded-lg flex items-center justify-center border-[1px] border-[#969595]'>{totalProducts}</span>
          </div>
          <div className="text-[#dcfafd] w-[400px] max-w-[90%] h-[200px] bg-[#0000002e] flex items-center justify-center flex-col gap-[20px] rounded-lg shadow-sm shadow-black backdrop-blur-lg md:text-[25px] text-[20px] border-[1px] border-[#969595]">
            Total No. of Orders : <span className='px-[20px] py-[10px] bg-[#030e11] rounded-lg flex items-center justify-center border-[1px] border-[#969595]'>{totalOrders}</span>
          </div>
        </div>
      </div>
    </div>
  )
}

export default Home
