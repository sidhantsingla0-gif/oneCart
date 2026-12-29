import React, { useContext, useEffect, useState } from 'react'
import Nav from '../component/Nav'
import Sidebar from '../component/Sidebar'
import { authDataContext } from '../context/AuthContext'
import axios from 'axios'
import { toast } from 'react-toastify'

function Lists() {
  const [list, setList] = useState([])
  const [editingId, setEditingId] = useState(null)
  const [draftStock, setDraftStock] = useState({})
  const [savingStock, setSavingStock] = useState(false)
  const { serverUrl } = useContext(authDataContext)

  const fetchList = async () => {
    try {
      const result = await axios.get(serverUrl + '/api/product/list')
      setList(result.data)
      console.log(result.data)
    } catch (error) {
      console.log(error)
    }
  }

  const removeProduct = async (id) => {
    try {
      let result = await axios.post(`${serverUrl}/api/product/remove/${id}`, {}, { withCredentials: true })
      if(result.data){
          fetchList()
          toast.success("Product removed successfully")
      }
      else{
          toast.error("Failed to remove product")
      }
    } catch (error) {
      console.log(error)
      toast.error("Failed to remove product")
    }
  }

  const startEditingStock = (item) => {
    const initial = {}
    for (const size of item.sizes || []) {
      const existing = item.stock?.[size]
      initial[size] = typeof existing === 'number' ? existing : 10
    }
    setEditingId(item._id)
    setDraftStock(initial)
  }

  const saveStock = async (id) => {
    setSavingStock(true)
    try {
      const result = await axios.post(
        `${serverUrl}/api/product/stock/${id}`,
        { stock: draftStock },
        { withCredentials: true }
      )
      if (result.data?.product) {
        setList((prev) => prev.map((p) => (p._id === id ? result.data.product : p)))
        toast.success("Stock updated successfully")
        setEditingId(null)
      }
    } catch (error) {
      console.log(error)
      toast.error(error.response?.data?.message || "Failed to update stock")
    } finally {
      setSavingStock(false)
    }
  }

  useEffect(() => {
    fetchList()
  }, [serverUrl])

  const getImageUrl = (image) => {
    if (!image) return '/fallback.png'
    if (image.startsWith('http')) return image

    const normalized = image
      .replace(/\\/g, '/')
      .replace(/^(public\/|\/public\/)/, '')
      .replace(/^\/+/, '')

    return `${serverUrl}/${normalized}`
  }

  return (
    <div className='w-[100vw] min-h-[100vh] bg-gradient-to-r from-[#141414] to-[#0c2025] text-white'>
      <Nav />
        <div className='w-[100%] h-[100%] flex items-center justify-start'>
          <Sidebar />
          <div className='w-[82%] h-[100%] lg:ml-[320px] md:ml-[230px] mt-[70px] flex flex-col gap-[30px] overflow-x-hidden py-[50px] ml-[100px]'>
            <div className='w-[400px] h-[50px] text-[28px] md:text-[40px] text-white'>All Listed Products</div>
            {
              list?.length > 0 ? (
                <div className='flex flex-col gap-4'>
                  {list.map((item, index) => {
                    const imageUrl = getImageUrl(item.image1)
                    const isEditing = editingId === item._id
                    return (
                      <div key={item._id || index} className='w-full bg-slate-600 rounded-xl flex flex-col gap-3 p-[14px] md:px-[30px]'>
                        <div className='flex items-center justify-between gap-4'>
                          <div className='flex items-center gap-[12px]'>
                            <img
                              src={imageUrl}
                              alt={item.name}
                              className='w-[80px] h-[80px] md:w-[120px] md:h-[100px] rounded-lg object-cover'
                            />
                            <div className='flex flex-col items-start justify-center'>
                              <div className='md:text-[20px] font-semibold'>{item.name}</div>
                              <div className='md:text-[16px] text-slate-200'>{item.category}</div>
                              <div className='md:text-[18px] font-medium'>₹{item.price}</div>
                              <div className='flex flex-wrap gap-1.5 mt-1'>
                                {(item.sizes || []).map((sz) => {
                                  const qty = item.stock?.[sz]
                                  const badgeColor =
                                    typeof qty !== 'number'
                                      ? 'bg-slate-700 text-slate-300'
                                      : qty <= 0
                                        ? 'bg-red-600 text-white'
                                        : qty <= 5
                                          ? 'bg-amber-400 text-black'
                                          : 'bg-emerald-500 text-black'
                                  return (
                                    <span key={sz} className={`px-2 py-0.5 text-xs font-semibold rounded ${badgeColor}`}>
                                      {sz}: {typeof qty === 'number' ? qty : '—'}
                                    </span>
                                  )
                                })}
                              </div>
                            </div>
                          </div>
                          <div className='flex items-center gap-3'>
                            <button
                              type='button'
                              onClick={() => (isEditing ? setEditingId(null) : startEditingStock(item))}
                              className='px-3 py-1.5 text-xs md:text-sm rounded-md bg-slate-800 hover:bg-slate-900 text-cyan-300 border border-slate-500 cursor-pointer'
                            >
                              {isEditing ? 'Cancel' : 'Edit Stock'}
                            </button>
                            <span className='w-[35px] h-[30px] flex items-center justify-center rounded-md md:hover:bg-red-300 md:hover:text-black cursor-pointer hover:text-red-300' onClick={() => removeProduct(item._id)}>X</span>
                          </div>
                        </div>

                        {isEditing && (
                          <div className='flex flex-wrap items-center gap-3 pt-2 border-t border-slate-500'>
                            {(item.sizes || []).map((sz) => (
                              <label key={sz} className='flex items-center gap-2 text-sm bg-slate-700 px-3 py-1.5 rounded'>
                                <span className='font-semibold'>{sz}</span>
                                <input
                                  type='number'
                                  min={0}
                                  value={draftStock[sz] ?? 0}
                                  onChange={(e) => {
                                    const parsed = Number.parseInt(e.target.value, 10)
                                    setDraftStock((prev) => ({
                                      ...prev,
                                      [sz]: Number.isNaN(parsed) ? 0 : Math.max(0, parsed),
                                    }))
                                  }}
                                  className='w-16 px-2 py-0.5 rounded bg-slate-800 border border-slate-500 text-white text-center'
                                />
                              </label>
                            ))}
                            <button
                              type='button'
                              disabled={savingStock}
                              onClick={() => saveStock(item._id)}
                              className='px-4 py-1.5 text-sm rounded bg-cyan-400 text-black font-semibold hover:bg-cyan-300 cursor-pointer disabled:opacity-50'
                            >
                              {savingStock ? 'Saving...' : 'Save Stock'}
                            </button>
                          </div>
                        )}
                      </div>

                    )
                  })}
                </div>
              ) : (
                <div className='text-white text-lg'>No products available</div>
              )
            }
          </div>
        </div>
    </div>
  )
}

export default Lists
