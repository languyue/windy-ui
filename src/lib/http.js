import axios from 'axios'
import { Notification, MessageBox } from 'element-ui'
import cookies from 'js-cookie'

axios.interceptors.request.use(
  (config) => {
    let token = cookies.get('token')
    if (token) {
      config.headers['Authorization'] = 'Bearer ' + token
    }
    return config
  },
  (error) => {
    Promise.reject(error)
  }
)

let isRedirecting = false

export function resetAuthRedirect() {
  isRedirecting = false
}

function isTokenInvalidResponse(error) {
  const response = error && error.response
  if (!response) {
    return false
  }
  const resData = response.data
  const bizCode =
    resData && typeof resData === 'object' ? resData.code : null
  if (bizCode == 'Auth.000001') {
    return true
  }
  const rawMessage =
    resData && typeof resData === 'object'
      ? resData.message || resData.msg || resData.error || ''
      : typeof resData === 'string'
      ? resData
      : ''
  const message = String(rawMessage || '').toLowerCase()
  if (response.status == 401) {
    return true
  }
  if (response.status == 403) {
    // 后端鉴权失败可能直接返回 HTTP 403，业务码为空或等于 403
    if (bizCode == '403' || bizCode == '401') {
      return true
    }
    return (
      message.includes('token') ||
      message.includes('令牌') ||
      message.includes('登录')
    )
  }
  return false
}

function buildLoginUrl() {
  let path = window.location.hash.replace(/^#/, '') || '/'
  return (
    window.location.origin +
    '/#/login?redirect=' +
    encodeURIComponent(path)
  )
}

function openLoginInNewTab() {
  const loginUrl = buildLoginUrl()
  let loginWindow = null
  try {
    loginWindow = window.open(loginUrl, 'windy-login-tab')
  } catch (e) {
    loginWindow = null
  }
  if (loginWindow) {
    try {
      loginWindow.opener = null
    } catch (e) {
      // 忽略跨窗口引用限制
    }
    Notification.warning({
      title: '登录已失效',
      message:
        '已在新标签页打开登录页，登录后返回当前页重试即可，未保存内容不会丢失。',
      duration: 6000,
    })
    setTimeout(() => {
      isRedirecting = false
    }, 1500)
    return
  }
  // 浏览器拦截异步 popup 时，改为用户点击后手动打开新标签页
  MessageBox.confirm(
    '当前登录状态已失效。为避免丢失当前页面未保存的内容，请在新标签页登录，登录完成后返回当前页重试即可。',
    '登录已失效',
    {
      confirmButtonText: '新标签页登录',
      cancelButtonText: '暂不登录',
      type: 'warning',
      closeOnClickModal: false,
    }
  )
    .then(() => {
      window.open(buildLoginUrl(), 'windy-login-tab')
    })
    .catch(() => {})
    .then(() => {
      isRedirecting = false
    })
}

axios.interceptors.response.use(
  (res) => {
    return res
  },
  (error) => {
    //后端不可达、超时、跨域时 error.response 为 undefined，
    //此时直接取 .data.code 会在拦截器内部再抛一次 TypeError，下面的"访问服务器失败"兜底永远走不到
    const resData = error.response ? error.response.data : null
    const bizCode = resData ? resData.code : null
    if (isTokenInvalidResponse(error)) {
      cookies.remove('token')
      if (isRedirecting) {
        return Promise.reject(error)
      }

      let path = window.location.hash.replace(/^#/, '') || '/'
      if (path.split('?')[0] == '/login') {
        return Promise.reject(error)
      }

      // 登录失效后只允许当前页触发一次，避免并发请求重复弹窗/打开多个标签页。
      isRedirecting = true
      openLoginInNewTab()
      return Promise.reject(error)
    }
    // 密码被重置后，服务端只放行改密与登出接口，其余请求统一引导到改密页
    if (bizCode == 'Auth.000009') {
      if (window.location.hash.indexOf('/password-reset') == -1) {
        window.location.replace(window.location.origin + '/#/password-reset')
      }
      return Promise.reject(error)
    }
    if (bizCode) {
      Notification.error({
        message: `[${bizCode}] ${resData.message}`,
      })
    } else {
      Notification.error({
        message: `访问服务器失败`,
      })
    }
    return Promise.reject(error)
  }
)

let base = ''
if (process.env.NODE_ENV != 'production') {
  base = '/api'
}

// 需要浏览器直接跳转（而不是 ajax）的后端接口，用同一个 base 前缀
export function apiBase() {
  return base
}
export default {
  get(url, config) {
    return new Promise((resolve, reject) => {
      axios
        .get(base + url, config)
        .then((res) => {
          if (res && res.status && res.status == 200) {
            resolve(res.data)
          } else {
            reject(res.data)
          }
        })
        .catch((e) => {
          reject(e)
        })
    })
  },
  delete(url, data) {
    return new Promise((resolve, reject) => {
      axios
        .delete(base + url, { data: data })
        .then((res) => {
          if (res && res.status && res.status == 200) {
            resolve(res.data)
          } else {
            reject(res.data)
          }
        })
        .catch((e) => {
          reject(e)
        })
    })
  },
  postFile(url, form) {
    return new Promise((resolve, reject) => {
      axios
        .post(base + url, form, {
          headers: {
            'Content-Type': 'application/x-www-form-urlencoded',
          },
        })
        .then((res) => {
          if (res && res.status && res.status == 200) {
            resolve(res.data)
          } else {
            reject(res.data)
          }
        })
        .catch((e) => {
          reject(e)
        })
    })
  },
  post(url, data) {
    return new Promise((resolve, reject) => {
      axios
        .post(base + url, data)
        .then((res) => {
          if (res && res.status && res.status == 200) {
            resolve(res.data)
          } else {
            reject(res.data)
          }
        })
        .catch((e) => {
          reject(e)
        })
    })
  },
  put(url, data) {
    return new Promise((resolve, reject) => {
      axios
        .put(base + url, data)
        .then((res) => {
          if (res && res.status && res.status == 200) {
            resolve(res.data)
          } else {
            reject(res.data)
          }
        })
        .catch((e) => {
          reject(e)
        })
    })
  },
}
