import axios from 'axios'
import { Notification } from 'element-ui'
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

axios.interceptors.response.use(
  (res) => {
    return res
  },
  (error) => {
    //后端不可达、超时、跨域时 error.response 为 undefined，
    //此时直接取 .data.code 会在拦截器内部再抛一次 TypeError，下面的"访问服务器失败"兜底永远走不到
    const resData = error.response ? error.response.data : null
    const bizCode = resData ? resData.code : null
    if (bizCode == 'Auth.000001') {
      cookies.remove('token')
      if (isRedirecting) {
        return Promise.reject(error)
      }

      let path = window.location.hash.replace(/^#/, '') || '/'
      if (path.split('?')[0] == '/login') {
        return Promise.reject(error)
      }

      // 登录失效后只允许当前页跳转一次，避免并发请求重复触发。
      isRedirecting = true
      let loginUrl =
        window.location.origin +
        '/#/login?redirect=' +
        encodeURIComponent(path)
      window.location.replace(loginUrl)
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
