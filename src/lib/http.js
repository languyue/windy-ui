import axios from 'axios'
import { Notification, MessageBox } from 'element-ui'
import cookies from 'js-cookie'

const TRACE_ID_HEADER = 'REQUEST-TRACE-ID'
const REFRESH_TOKEN_COOKIE = 'refreshToken'
const REFRESH_URL = '/v1/devops/user/token/refresh'

let base = ''
if (process.env.NODE_ENV != 'production') {
  base = '/api'
}

// 与后端 TidInterceptor 保持一致：32 位无横线 UUID
function newTraceId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID().replace(/-/g, '')
  }
  if (
    typeof crypto !== 'undefined' &&
    typeof crypto.getRandomValues === 'function'
  ) {
    const bytes = new Uint8Array(16)
    crypto.getRandomValues(bytes)
    return Array.prototype.map
      .call(bytes, (b) => b.toString(16).padStart(2, '0'))
      .join('')
  }
  let traceId = ''
  for (let i = 0; i < 32; i++) {
    traceId += Math.floor(Math.random() * 16).toString(16)
  }
  return traceId
}

/**
 * 登录/刷新成功后统一写入访问凭证与刷新凭证 Cookie
 */
export function saveSession(result) {
  if (!result || !result.token) {
    return
  }
  cookies.set('token', result.token, {
    path: '/',
    // 会话统一 7 天绝对有效期，expireTime 为后端返回的剩余秒数
    expires: Math.max(1, Math.ceil((result.expireTime || 604800) / 86400)),
  })
  if (result.refreshToken) {
    let expires = 7
    if (result.refreshExpireTime) {
      const remainMs = Number(result.refreshExpireTime) - Date.now()
      if (remainMs > 0) {
        expires = Math.max(1, Math.ceil(remainMs / 86400000))
      }
    }
    cookies.set(REFRESH_TOKEN_COOKIE, result.refreshToken, {
      path: '/',
      expires: expires,
    })
  }
}

/**
 * 清理本地登录态（访问凭证与刷新凭证）
 */
export function clearSession() {
  cookies.remove('token')
  cookies.remove(REFRESH_TOKEN_COOKIE)
}

let refreshPromise = null

/**
 * 使用刷新凭证换取新的访问凭证，多个并发请求共享同一次刷新
 */
export function refreshAccessToken() {
  if (refreshPromise) {
    return refreshPromise
  }
  const refreshToken = cookies.get(REFRESH_TOKEN_COOKIE)
  if (!refreshToken) {
    return Promise.resolve(null)
  }
  refreshPromise = axios
    .post(
      base + REFRESH_URL,
      { refreshToken: refreshToken },
      {
        __silent: true,
        headers: { [TRACE_ID_HEADER]: newTraceId() },
      }
    )
    .then((res) => {
      const body = (res && res.data) || {}
      const result = body.data || {}
      if (result && result.token) {
        saveSession(result)
        return result.token
      }
      return null
    })
    .catch(() => null)
    .then((token) => {
      refreshPromise = null
      return token
    })
  return refreshPromise
}

axios.interceptors.request.use(
  (config) => {
    let token = cookies.get('token')
    if (token) {
      config.headers['Authorization'] = 'Bearer ' + token
    }
    const traceId = newTraceId()
    config.headers[TRACE_ID_HEADER] = traceId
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

// API 管理页、用例详情页、流水线编排页存在大量未保存的编辑内容，
// 登录失效时保留当前页：先弹框确认，确认后在新标签页登录；
// 其余页面直接重定向到登录页，登录成功后回跳当前地址
const PRESERVE_PAGE_PATHS = [
  '/feature',
  '/service/resource',
  '/pipeline/template',
  '/pipeline/action-studio',
]
const PRESERVE_PAGE_PREFIXES = ['/pipeline/workbench']

export function shouldPreserveCurrentPage(path) {
  const routePath = (path.split('?')[0] || '').replace(/\/+$/, '') || '/'
  if (PRESERVE_PAGE_PATHS.indexOf(routePath) !== -1) {
    return true
  }
  return PRESERVE_PAGE_PREFIXES.some(
    (prefix) =>
      routePath == prefix || routePath.indexOf(prefix + '/') === 0
  )
}

// 保留页登录失效：先弹窗确认，确认后在新标签页打开登录页，当前页保持不动。
// isRedirecting 兼作并发锁：同一时刻只允许一个弹窗/跳转
// （路由守卫与响应拦截器共用，避免重复弹窗）
export function promptLoginInNewTab() {
  if (isRedirecting) {
    return
  }
  isRedirecting = true
  const loginUrl = buildLoginUrl()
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
      let loginWindow = null
      try {
        // 不能用固定窗口名：登录成功的标签页 window.name 仍是该名字，
        // 再次失效时 window.open 会复用已有/当前标签页而不是新开，改用 _blank 每次新开
        loginWindow = window.open(loginUrl, '_blank')
      } catch (e) {
        loginWindow = null
      }
      if (loginWindow) {
        try {
          loginWindow.opener = null
        } catch (e) {
          // 忽略跨窗口引用限制
        }
        return
      }
      Notification.warning({
        title: '登录已失效',
        message: '新标签页被浏览器拦截，请允许本站弹出窗口后重试。',
        duration: 6000,
      })
    })
    .catch(() => {})
    .then(() => {
      isRedirecting = false
    })
}

function handleAuthInvalid(error) {
  clearSession()
  if (isRedirecting) {
    return Promise.reject(error)
  }
  let path = window.location.hash.replace(/^#/, '') || '/'
  if (path.split('?')[0] == '/login') {
    return Promise.reject(error)
  }
  if (shouldPreserveCurrentPage(path)) {
    // 保留页：弹窗确认后新标签页登录，当前页不跳转
    promptLoginInNewTab()
  } else {
    isRedirecting = true
    window.location.replace(buildLoginUrl())
  }
  return Promise.reject(error)
}

const SYSTEM_GIT_NOT_CONFIGURED_CODE = 'Service.000022'
let gitConfigGuideShowing = false

// 系统未配置 Git 信息：弹窗引导前往「系统配置 - Git 配置」完善配置，
// 并发请求同时失败时只弹一次；已在系统配置页时仅提示不跳转
function guideToSystemGitConfig(resData) {
  const message =
    (resData && resData.message) ||
    '系统未配置Git信息，请前往系统配置中完善Git配置'
  const currentPath = (window.location.hash.replace(/^#/, '') || '/').split(
    '?'
  )[0]
  if (currentPath == '/system') {
    Notification.error({
      message: `[${SYSTEM_GIT_NOT_CONFIGURED_CODE}] ${message}`,
    })
    return
  }
  if (gitConfigGuideShowing) {
    return
  }
  gitConfigGuideShowing = true
  MessageBox.confirm(message, 'Git 配置未完成', {
    confirmButtonText: '前往系统配置',
    cancelButtonText: '暂不前往',
    type: 'warning',
    closeOnClickModal: false,
  })
    .then(() => {
      window.location.hash = '#/system'
    })
    .catch(() => {})
    .then(() => {
      gitConfigGuideShowing = false
    })
}

axios.interceptors.response.use(
  (res) => {
    return res
  },
  (error) => {
    //后端不可达、超时、跨域时 error.response 为 undefined，
    //此时直接取 .data.code 会在拦截器内部再抛一次 TypeError，下面的"访问服务器失败"兜底永远走不到
    const config = error ? error.config : null
    const requestUrl = (config && config.url) || ''
    const isRefreshRequest = requestUrl.indexOf('/user/token/refresh') !== -1
    if (config && (config.__silent || isRefreshRequest)) {
      return Promise.reject(error)
    }
    const resData = error.response ? error.response.data : null
    const bizCode = resData ? resData.code : null
    if (isTokenInvalidResponse(error)) {
      const isLoginRequest = requestUrl.indexOf('/user/login') !== -1
      // 访问令牌失效时优先尝试用刷新令牌无感续期并重放原请求一次
      if (
        config &&
        !isLoginRequest &&
        !config.__refreshRetried &&
        cookies.get(REFRESH_TOKEN_COOKIE)
      ) {
        return refreshAccessToken().then((token) => {
          if (token) {
            config.__refreshRetried = true
            if (!config.headers) {
              config.headers = {}
            }
            config.headers['Authorization'] = 'Bearer ' + token
            return axios(config)
          }
          return handleAuthInvalid(error)
        })
      }
      return handleAuthInvalid(error)
    }
    // 密码被重置后，服务端只放行改密与登出接口，其余请求统一引导到改密页
    if (bizCode == 'Auth.000009') {
      if (window.location.hash.indexOf('/password-reset') == -1) {
        window.location.replace(window.location.origin + '/#/password-reset')
      }
      return Promise.reject(error)
    }
    // 系统未配置 Git 信息：引导用户前往系统配置完善 Git 配置
    if (bizCode == SYSTEM_GIT_NOT_CONFIGURED_CODE) {
      guideToSystemGitConfig(resData)
      return Promise.reject(error)
    }
    if (bizCode) {
      Notification.error({
        message: `[${bizCode}] ${resData.message}`,
      })
    } else {
      Notification.error({
        message: '访问服务器失败',
      })
    }
    return Promise.reject(error)
  }
)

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
  delete(url, data, config) {
    return new Promise((resolve, reject) => {
      const options = Object.assign({}, config || {}, { data: data })
      axios
        .delete(base + url, options)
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
  post(url, data, config) {
    return new Promise((resolve, reject) => {
      axios
        .post(base + url, data, config)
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
  put(url, data, config) {
    return new Promise((resolve, reject) => {
      axios
        .put(base + url, data, config)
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
