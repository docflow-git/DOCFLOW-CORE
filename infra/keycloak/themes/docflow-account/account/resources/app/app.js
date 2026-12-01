function Ab(c, i) {
  for (var f = 0; f < i.length; f++) {
    const r = i[f];
    if (typeof r != "string" && !Array.isArray(r)) {
      for (const b in r)
        if (b !== "default" && !(b in c)) {
          const T = Object.getOwnPropertyDescriptor(r, b);
          T && Object.defineProperty(c, b, T.get ? T : {
            enumerable: !0,
            get: () => r[b]
          });
        }
    }
  }
  return Object.freeze(Object.defineProperty(c, Symbol.toStringTag, { value: "Module" }));
}
function Nb(c) {
  return c && c.__esModule && Object.prototype.hasOwnProperty.call(c, "default") ? c.default : c;
}
var us = { exports: {} }, wu = {};
var iv;
function wb() {
  if (iv) return wu;
  iv = 1;
  var c = /* @__PURE__ */ Symbol.for("react.transitional.element"), i = /* @__PURE__ */ Symbol.for("react.fragment");
  function f(r, b, T) {
    var C = null;
    if (T !== void 0 && (C = "" + T), b.key !== void 0 && (C = "" + b.key), "key" in b) {
      T = {};
      for (var R in b)
        R !== "key" && (T[R] = b[R]);
    } else T = b;
    return b = T.ref, {
      $$typeof: c,
      type: r,
      key: C,
      ref: b !== void 0 ? b : null,
      props: T
    };
  }
  return wu.Fragment = i, wu.jsx = f, wu.jsxs = f, wu;
}
var cv;
function Ob() {
  return cv || (cv = 1, us.exports = wb()), us.exports;
}
var w = Ob(), is = { exports: {} }, fe = {};
var ov;
function Rb() {
  if (ov) return fe;
  ov = 1;
  var c = /* @__PURE__ */ Symbol.for("react.transitional.element"), i = /* @__PURE__ */ Symbol.for("react.portal"), f = /* @__PURE__ */ Symbol.for("react.fragment"), r = /* @__PURE__ */ Symbol.for("react.strict_mode"), b = /* @__PURE__ */ Symbol.for("react.profiler"), T = /* @__PURE__ */ Symbol.for("react.consumer"), C = /* @__PURE__ */ Symbol.for("react.context"), R = /* @__PURE__ */ Symbol.for("react.forward_ref"), j = /* @__PURE__ */ Symbol.for("react.suspense"), O = /* @__PURE__ */ Symbol.for("react.memo"), U = /* @__PURE__ */ Symbol.for("react.lazy"), p = /* @__PURE__ */ Symbol.for("react.activity"), H = /* @__PURE__ */ Symbol.for("react.view_transition"), I = Symbol.iterator;
  function $(d) {
    return d === null || typeof d != "object" ? null : (d = I && d[I] || d["@@iterator"], typeof d == "function" ? d : null);
  }
  var re = {
    isMounted: function() {
      return !1;
    },
    enqueueForceUpdate: function() {
    },
    enqueueReplaceState: function() {
    },
    enqueueSetState: function() {
    }
  }, Q = Object.assign, se = {};
  function ee(d, v, _) {
    this.props = d, this.context = v, this.refs = se, this.updater = _ || re;
  }
  ee.prototype.isReactComponent = {}, ee.prototype.setState = function(d, v) {
    if (typeof d != "object" && typeof d != "function" && d != null)
      throw Error(
        "takes an object of state variables to update or a function which returns an object of state variables."
      );
    this.updater.enqueueSetState(this, d, v, "setState");
  }, ee.prototype.forceUpdate = function(d) {
    this.updater.enqueueForceUpdate(this, d, "forceUpdate");
  };
  function ge() {
  }
  ge.prototype = ee.prototype;
  function ze(d, v, _) {
    this.props = d, this.context = v, this.refs = se, this.updater = _ || re;
  }
  var Ee = ze.prototype = new ge();
  Ee.constructor = ze, Q(Ee, ee.prototype), Ee.isPureReactComponent = !0;
  var De = Array.isArray;
  function le() {
  }
  var k = { H: null, A: null, T: null, S: null }, Ue = Object.prototype.hasOwnProperty;
  function qe(d, v, _) {
    var B = _.ref;
    return {
      $$typeof: c,
      type: d,
      key: v,
      ref: B !== void 0 ? B : null,
      props: _
    };
  }
  function Ge(d, v) {
    return qe(d.type, v, d.props);
  }
  function Be(d) {
    return typeof d == "object" && d !== null && d.$$typeof === c;
  }
  function mt(d) {
    var v = { "=": "=0", ":": "=2" };
    return "$" + d.replace(/[=:]/g, function(_) {
      return v[_];
    });
  }
  var at = /\/+/g;
  function Ae(d, v) {
    return typeof d == "object" && d !== null && d.key != null ? mt("" + d.key) : v.toString(36);
  }
  function X(d) {
    switch (d.status) {
      case "fulfilled":
        return d.value;
      case "rejected":
        throw d.reason;
      default:
        switch (typeof d.status == "string" ? d.then(le, le) : (d.status = "pending", d.then(
          function(v) {
            d.status === "pending" && (d.status = "fulfilled", d.value = v);
          },
          function(v) {
            d.status === "pending" && (d.status = "rejected", d.reason = v);
          }
        )), d.status) {
          case "fulfilled":
            return d.value;
          case "rejected":
            throw d.reason;
        }
    }
    throw d;
  }
  function ae(d, v, _, B, K) {
    var V = typeof d;
    (V === "undefined" || V === "boolean") && (d = null);
    var ie = !1;
    if (d === null) ie = !0;
    else
      switch (V) {
        case "bigint":
        case "string":
        case "number":
          ie = !0;
          break;
        case "object":
          switch (d.$$typeof) {
            case c:
            case i:
              ie = !0;
              break;
            case U:
              return ie = d._init, ae(
                ie(d._payload),
                v,
                _,
                B,
                K
              );
          }
      }
    if (ie)
      return K = K(d), ie = B === "" ? "." + Ae(d, 0) : B, De(K) ? (_ = "", ie != null && (_ = ie.replace(at, "$&/") + "/"), ae(K, v, _, "", function(Le) {
        return Le;
      })) : K != null && (Be(K) && (K = Ge(
        K,
        _ + (K.key == null || d && d.key === K.key ? "" : ("" + K.key).replace(
          at,
          "$&/"
        ) + "/") + ie
      )), v.push(K)), 1;
    ie = 0;
    var J = B === "" ? "." : B + ":";
    if (De(d))
      for (var ne = 0; ne < d.length; ne++)
        B = d[ne], V = J + Ae(B, ne), ie += ae(
          B,
          v,
          _,
          V,
          K
        );
    else if (ne = $(d), typeof ne == "function")
      for (d = ne.call(d), ne = 0; !(B = d.next()).done; )
        B = B.value, V = J + Ae(B, ne++), ie += ae(
          B,
          v,
          _,
          V,
          K
        );
    else if (V === "object") {
      if (typeof d.then == "function")
        return ae(
          X(d),
          v,
          _,
          B,
          K
        );
      throw v = String(d), Error(
        "Objects are not valid as a React child (found: " + (v === "[object Object]" ? "object with keys {" + Object.keys(d).join(", ") + "}" : v) + "). If you meant to render a collection of children, use an array instead."
      );
    }
    return ie;
  }
  function ce(d, v, _) {
    if (d == null) return d;
    var B = [], K = 0;
    return ae(d, B, "", "", function(V) {
      return v.call(_, V, K++);
    }), B;
  }
  function m(d) {
    if (d._status === -1) {
      var v = d._result, _ = v();
      _.then(
        function(B) {
          (d._status === 0 || d._status === -1) && (d._status = 1, d._result = B, _.status === void 0 && (_.status = "fulfilled", _.value = B));
        },
        function(B) {
          (d._status === 0 || d._status === -1) && (d._status = 2, d._result = B, _.status === void 0 && (_.status = "rejected", _.reason = B));
        }
      ), d._status === -1 && (d._status = 0, d._result = _);
    }
    if (d._status === 1) return d._result.default;
    throw d._result;
  }
  var g = typeof reportError == "function" ? reportError : function(d) {
    if (typeof window == "object" && typeof window.ErrorEvent == "function") {
      var v = new window.ErrorEvent("error", {
        bubbles: !0,
        cancelable: !0,
        message: typeof d == "object" && d !== null && typeof d.message == "string" ? String(d.message) : String(d),
        error: d
      });
      if (!window.dispatchEvent(v)) return;
    } else if (typeof process == "object" && typeof process.emit == "function") {
      process.emit("uncaughtException", d);
      return;
    }
    console.error(d);
  };
  function q(d) {
    var v = k.T, _ = {};
    _.types = v !== null ? v.types : null, k.T = _;
    try {
      var B = d(), K = k.S;
      K !== null && K(_, B), typeof B == "object" && B !== null && typeof B.then == "function" && B.then(le, g);
    } catch (V) {
      g(V);
    } finally {
      v !== null && _.types !== null && (v.types = _.types), k.T = v;
    }
  }
  function G(d) {
    var v = k.T;
    if (v !== null) {
      var _ = v.types;
      _ === null ? v.types = [d] : _.indexOf(d) === -1 && _.push(d);
    } else q(G.bind(null, d));
  }
  var Y = {
    map: ce,
    forEach: function(d, v, _) {
      ce(
        d,
        function() {
          v.apply(this, arguments);
        },
        _
      );
    },
    count: function(d) {
      var v = 0;
      return ce(d, function() {
        v++;
      }), v;
    },
    toArray: function(d) {
      return ce(d, function(v) {
        return v;
      }) || [];
    },
    only: function(d) {
      if (!Be(d))
        throw Error(
          "React.Children.only expected to receive a single React element child."
        );
      return d;
    }
  };
  return fe.Activity = p, fe.Children = Y, fe.Component = ee, fe.Fragment = f, fe.Profiler = b, fe.PureComponent = ze, fe.StrictMode = r, fe.Suspense = j, fe.ViewTransition = H, fe.__CLIENT_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE = k, fe.__COMPILER_RUNTIME = {
    __proto__: null,
    c: function(d) {
      return k.H.useMemoCache(d);
    }
  }, fe.addTransitionType = G, fe.cache = function(d) {
    return function() {
      return d.apply(null, arguments);
    };
  }, fe.cacheSignal = function() {
    return null;
  }, fe.cloneElement = function(d, v, _) {
    if (d == null)
      throw Error(
        "The argument must be a React element, but you passed " + d + "."
      );
    var B = Q({}, d.props), K = d.key;
    if (v != null)
      for (V in v.key !== void 0 && (K = "" + v.key), v)
        !Ue.call(v, V) || V === "key" || V === "__self" || V === "__source" || V === "ref" && v.ref === void 0 || (B[V] = v[V]);
    var V = arguments.length - 2;
    if (V === 1) B.children = _;
    else if (1 < V) {
      for (var ie = Array(V), J = 0; J < V; J++)
        ie[J] = arguments[J + 2];
      B.children = ie;
    }
    return qe(d.type, K, B);
  }, fe.createContext = function(d) {
    return d = {
      $$typeof: C,
      _currentValue: d,
      _currentValue2: d,
      _threadCount: 0,
      Provider: null,
      Consumer: null
    }, d.Provider = d, d.Consumer = {
      $$typeof: T,
      _context: d
    }, d;
  }, fe.createElement = function(d, v, _) {
    var B, K = {}, V = null;
    if (v != null)
      for (B in v.key !== void 0 && (V = "" + v.key), v)
        Ue.call(v, B) && B !== "key" && B !== "__self" && B !== "__source" && (K[B] = v[B]);
    var ie = arguments.length - 2;
    if (ie === 1) K.children = _;
    else if (1 < ie) {
      for (var J = Array(ie), ne = 0; ne < ie; ne++)
        J[ne] = arguments[ne + 2];
      K.children = J;
    }
    if (d && d.defaultProps)
      for (B in ie = d.defaultProps, ie)
        K[B] === void 0 && (K[B] = ie[B]);
    return qe(d, V, K);
  }, fe.createRef = function() {
    return { current: null };
  }, fe.forwardRef = function(d) {
    return { $$typeof: R, render: d };
  }, fe.isValidElement = Be, fe.lazy = function(d) {
    return {
      $$typeof: U,
      _payload: { _status: -1, _result: d },
      _init: m
    };
  }, fe.memo = function(d, v) {
    return {
      $$typeof: O,
      type: d,
      compare: v === void 0 ? null : v
    };
  }, fe.startTransition = q, fe.unstable_useCacheRefresh = function() {
    return k.H.useCacheRefresh();
  }, fe.use = function(d) {
    return k.H.use(d);
  }, fe.useActionState = function(d, v, _) {
    return k.H.useActionState(d, v, _);
  }, fe.useCallback = function(d, v) {
    return k.H.useCallback(d, v);
  }, fe.useContext = function(d) {
    return k.H.useContext(d);
  }, fe.useDebugValue = function() {
  }, fe.useDeferredValue = function(d, v) {
    return k.H.useDeferredValue(d, v);
  }, fe.useEffect = function(d, v) {
    return k.H.useEffect(d, v);
  }, fe.useEffectEvent = function(d) {
    return k.H.useEffectEvent(d);
  }, fe.useId = function() {
    return k.H.useId();
  }, fe.useImperativeHandle = function(d, v, _) {
    return k.H.useImperativeHandle(d, v, _);
  }, fe.useInsertionEffect = function(d, v) {
    return k.H.useInsertionEffect(d, v);
  }, fe.useLayoutEffect = function(d, v) {
    return k.H.useLayoutEffect(d, v);
  }, fe.useMemo = function(d, v) {
    return k.H.useMemo(d, v);
  }, fe.useOptimistic = function(d, v) {
    return k.H.useOptimistic(d, v);
  }, fe.useReducer = function(d, v, _) {
    return k.H.useReducer(d, v, _);
  }, fe.useRef = function(d) {
    return k.H.useRef(d);
  }, fe.useState = function(d) {
    return k.H.useState(d);
  }, fe.useSyncExternalStore = function(d, v, _) {
    return k.H.useSyncExternalStore(
      d,
      v,
      _
    );
  }, fe.useTransition = function() {
    return k.H.useTransition();
  }, fe.version = "19.3.1", fe;
}
var rv;
function xs() {
  return rv || (rv = 1, is.exports = Rb()), is.exports;
}
var L = xs();
const Ub = /* @__PURE__ */ Nb(L), Ec = /* @__PURE__ */ Ab({
  __proto__: null,
  default: Ub
}, [L]);
var cs = { exports: {} }, Ou = {}, os = { exports: {} }, rs = {};
var sv;
function Mb() {
  return sv || (sv = 1, (function(c) {
    function i(X, ae) {
      var ce = X.length;
      X.push(ae);
      e: for (; 0 < ce; ) {
        var m = ce - 1 >>> 1, g = X[m];
        if (0 < b(g, ae))
          X[m] = ae, X[ce] = g, ce = m;
        else break e;
      }
    }
    function f(X) {
      return X.length === 0 ? null : X[0];
    }
    function r(X) {
      if (X.length === 0) return null;
      var ae = X[0], ce = X.pop();
      if (ce !== ae) {
        X[0] = ce;
        e: for (var m = 0, g = X.length, q = g >>> 1; m < q; ) {
          var G = 2 * (m + 1) - 1, Y = X[G], d = G + 1, v = X[d];
          if (0 > b(Y, ce))
            d < g && 0 > b(v, Y) ? (X[m] = v, X[d] = ce, m = d) : (X[m] = Y, X[G] = ce, m = G);
          else if (d < g && 0 > b(v, ce))
            X[m] = v, X[d] = ce, m = d;
          else break e;
        }
      }
      return ae;
    }
    function b(X, ae) {
      var ce = X.sortIndex - ae.sortIndex;
      return ce !== 0 ? ce : X.id - ae.id;
    }
    if (c.unstable_now = void 0, typeof performance == "object" && typeof performance.now == "function") {
      var T = performance;
      c.unstable_now = function() {
        return T.now();
      };
    } else {
      var C = Date, R = C.now();
      c.unstable_now = function() {
        return C.now() - R;
      };
    }
    var j = [], O = [], U = 1, p = null, H = 3, I = !1, $ = !1, re = !1, Q = !1, se = typeof setTimeout == "function" ? setTimeout : null, ee = typeof clearTimeout == "function" ? clearTimeout : null, ge = typeof setImmediate < "u" ? setImmediate : null;
    function ze(X) {
      for (var ae = f(O); ae !== null; ) {
        if (ae.callback === null) r(O);
        else if (ae.startTime <= X)
          r(O), ae.sortIndex = ae.expirationTime, i(j, ae);
        else break;
        ae = f(O);
      }
    }
    function Ee(X) {
      if (re = !1, ze(X), !$)
        if (f(j) !== null)
          $ = !0, De || (De = !0, Be());
        else {
          var ae = f(O);
          ae !== null && Ae(Ee, ae.startTime - X);
        }
    }
    var De = !1, le = -1, k = 5, Ue = -1;
    function qe() {
      return Q ? !0 : !(c.unstable_now() - Ue < k);
    }
    function Ge() {
      if (Q = !1, De) {
        var X = c.unstable_now();
        Ue = X;
        var ae = !0;
        try {
          e: {
            $ = !1, re && (re = !1, ee(le), le = -1), I = !0;
            var ce = H;
            try {
              t: {
                for (ze(X), p = f(j); p !== null && !(p.expirationTime > X && qe()); ) {
                  var m = p.callback;
                  if (typeof m == "function") {
                    p.callback = null, H = p.priorityLevel;
                    var g = m(
                      p.expirationTime <= X
                    );
                    if (X = c.unstable_now(), typeof g == "function") {
                      p.callback = g, ze(X), ae = !0;
                      break t;
                    }
                    p === f(j) && r(j), ze(X);
                  } else r(j);
                  p = f(j);
                }
                if (p !== null) ae = !0;
                else {
                  var q = f(O);
                  q !== null && Ae(
                    Ee,
                    q.startTime - X
                  ), ae = !1;
                }
              }
              break e;
            } finally {
              p = null, H = ce, I = !1;
            }
            ae = void 0;
          }
        } finally {
          ae ? Be() : De = !1;
        }
      }
    }
    var Be;
    if (typeof ge == "function")
      Be = function() {
        ge(Ge);
      };
    else if (typeof MessageChannel < "u") {
      var mt = new MessageChannel(), at = mt.port2;
      mt.port1.onmessage = Ge, Be = function() {
        at.postMessage(null);
      };
    } else
      Be = function() {
        se(Ge, 0);
      };
    function Ae(X, ae) {
      le = se(function() {
        X(c.unstable_now());
      }, ae);
    }
    c.unstable_IdlePriority = 5, c.unstable_ImmediatePriority = 1, c.unstable_LowPriority = 4, c.unstable_NormalPriority = 3, c.unstable_Profiling = null, c.unstable_UserBlockingPriority = 2, c.unstable_cancelCallback = function(X) {
      X.callback = null;
    }, c.unstable_forceFrameRate = function(X) {
      0 > X || 125 < X ? console.error(
        "forceFrameRate takes a positive int between 0 and 125, forcing frame rates higher than 125 fps is not supported"
      ) : k = 0 < X ? Math.floor(1e3 / X) : 5;
    }, c.unstable_getCurrentPriorityLevel = function() {
      return H;
    }, c.unstable_next = function(X) {
      switch (H) {
        case 1:
        case 2:
        case 3:
          var ae = 3;
          break;
        default:
          ae = H;
      }
      var ce = H;
      H = ae;
      try {
        return X();
      } finally {
        H = ce;
      }
    }, c.unstable_requestPaint = function() {
      Q = !0;
    }, c.unstable_runWithPriority = function(X, ae) {
      switch (X) {
        case 1:
        case 2:
        case 3:
        case 4:
        case 5:
          break;
        default:
          X = 3;
      }
      var ce = H;
      H = X;
      try {
        return ae();
      } finally {
        H = ce;
      }
    }, c.unstable_scheduleCallback = function(X, ae, ce) {
      var m = c.unstable_now();
      switch (typeof ce == "object" && ce !== null ? (ce = ce.delay, ce = typeof ce == "number" && 0 < ce ? m + ce : m) : ce = m, X) {
        case 1:
          var g = -1;
          break;
        case 2:
          g = 250;
          break;
        case 5:
          g = 1073741823;
          break;
        case 4:
          g = 1e4;
          break;
        default:
          g = 5e3;
      }
      return g = ce + g, X = {
        id: U++,
        callback: ae,
        priorityLevel: X,
        startTime: ce,
        expirationTime: g,
        sortIndex: -1
      }, ce > m ? (X.sortIndex = ce, i(O, X), f(j) === null && X === f(O) && (re ? (ee(le), le = -1) : re = !0, Ae(Ee, ce - m))) : (X.sortIndex = g, i(j, X), $ || I || ($ = !0, De || (De = !0, Be()))), X;
    }, c.unstable_shouldYield = qe, c.unstable_wrapCallback = function(X) {
      var ae = H;
      return function() {
        var ce = H;
        H = ae;
        try {
          return X.apply(this, arguments);
        } finally {
          H = ce;
        }
      };
    };
  })(rs)), rs;
}
var fv;
function Db() {
  return fv || (fv = 1, os.exports = Mb()), os.exports;
}
var ss = { exports: {} }, dt = {};
var dv;
function jb() {
  if (dv) return dt;
  dv = 1;
  var c = xs();
  function i(U) {
    var p = "https://react.dev/errors/" + U;
    if (1 < arguments.length) {
      p += "?args[]=" + encodeURIComponent(arguments[1]);
      for (var H = 2; H < arguments.length; H++)
        p += "&args[]=" + encodeURIComponent(arguments[H]);
    }
    return "Minified React error #" + U + "; visit " + p + " for the full message or use the non-minified dev environment for full errors and additional helpful warnings.";
  }
  function f() {
  }
  var r = {
    d: {
      f,
      r: function() {
        throw Error(i(522));
      },
      D: f,
      C: f,
      L: f,
      m: f,
      X: f,
      S: f,
      M: f
    },
    p: 0,
    findDOMNode: null
  }, b = /* @__PURE__ */ Symbol.for("react.portal"), T = /* @__PURE__ */ Symbol.for("react.recoverable"), C = /* @__PURE__ */ Symbol.for("react.optimistic_key");
  function R(U, p, H) {
    var I = 3 < arguments.length && arguments[3] !== void 0 ? arguments[3] : null;
    return {
      $$typeof: b,
      key: I == null ? null : I === C ? C : "" + I,
      children: U,
      containerInfo: p,
      implementation: H
    };
  }
  var j = c.__CLIENT_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE;
  function O(U, p) {
    if (U === "font") return "";
    if (typeof p == "string")
      return p === "use-credentials" ? p : "";
  }
  return dt.__DOM_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE = r, dt.browser = function(U) {
    return { $$typeof: T, _reason: U };
  }, dt.createPortal = function(U, p) {
    var H = 2 < arguments.length && arguments[2] !== void 0 ? arguments[2] : null;
    if (!p || p.nodeType !== 1 && p.nodeType !== 9 && p.nodeType !== 11)
      throw Error(i(299));
    return R(U, p, null, H);
  }, dt.flushSync = function(U) {
    var p = j.T, H = r.p;
    try {
      if (j.T = null, r.p = 2, U) return U();
    } finally {
      j.T = p, r.p = H, r.d.f();
    }
  }, dt.preconnect = function(U, p) {
    typeof U == "string" && (p ? (p = p.crossOrigin, p = typeof p == "string" ? p === "use-credentials" ? p : "" : void 0) : p = null, r.d.C(U, p));
  }, dt.prefetchDNS = function(U) {
    typeof U == "string" && r.d.D(U);
  }, dt.preinit = function(U, p) {
    if (typeof U == "string" && p && typeof p.as == "string") {
      var H = p.as, I = O(H, p.crossOrigin), $ = typeof p.integrity == "string" ? p.integrity : void 0, re = typeof p.fetchPriority == "string" ? p.fetchPriority : void 0;
      H === "style" ? r.d.S(
        U,
        typeof p.precedence == "string" ? p.precedence : void 0,
        {
          crossOrigin: I,
          integrity: $,
          fetchPriority: re
        }
      ) : H === "script" && r.d.X(U, {
        crossOrigin: I,
        integrity: $,
        fetchPriority: re,
        nonce: typeof p.nonce == "string" ? p.nonce : void 0
      });
    }
  }, dt.preinitModule = function(U, p) {
    if (typeof U == "string")
      if (typeof p == "object" && p !== null) {
        if (p.as == null || p.as === "script") {
          var H = O(
            p.as,
            p.crossOrigin
          );
          r.d.M(U, {
            crossOrigin: H,
            integrity: typeof p.integrity == "string" ? p.integrity : void 0,
            nonce: typeof p.nonce == "string" ? p.nonce : void 0,
            fetchPriority: typeof p.fetchPriority == "string" ? p.fetchPriority : void 0
          });
        }
      } else p == null && r.d.M(U);
  }, dt.preload = function(U, p) {
    if (typeof U == "string" && typeof p == "object" && p !== null && typeof p.as == "string") {
      var H = p.as, I = O(H, p.crossOrigin);
      r.d.L(U, H, {
        crossOrigin: I,
        integrity: typeof p.integrity == "string" ? p.integrity : void 0,
        nonce: typeof p.nonce == "string" ? p.nonce : void 0,
        type: typeof p.type == "string" ? p.type : void 0,
        fetchPriority: typeof p.fetchPriority == "string" ? p.fetchPriority : void 0,
        referrerPolicy: typeof p.referrerPolicy == "string" ? p.referrerPolicy : void 0,
        imageSrcSet: typeof p.imageSrcSet == "string" ? p.imageSrcSet : void 0,
        imageSizes: typeof p.imageSizes == "string" ? p.imageSizes : void 0,
        media: typeof p.media == "string" ? p.media : void 0
      });
    }
  }, dt.preloadModule = function(U, p) {
    if (typeof U == "string")
      if (p) {
        var H = O(p.as, p.crossOrigin);
        r.d.m(U, {
          as: typeof p.as == "string" && p.as !== "script" ? p.as : void 0,
          crossOrigin: H,
          integrity: typeof p.integrity == "string" ? p.integrity : void 0,
          nonce: typeof p.nonce == "string" ? p.nonce : void 0,
          fetchPriority: typeof p.fetchPriority == "string" ? p.fetchPriority : void 0
        });
      } else r.d.m(U);
  }, dt.requestFormReset = function(U) {
    r.d.r(U);
  }, dt.unstable_batchedUpdates = function(U, p) {
    return U(p);
  }, dt.useFormState = function(U, p, H) {
    return j.H.useFormState(U, p, H);
  }, dt.useFormStatus = function() {
    return j.H.useHostTransitionStatus();
  }, dt.version = "19.3.1", dt;
}
var mv;
function Nv() {
  if (mv) return ss.exports;
  mv = 1;
  function c() {
    if (!(typeof __REACT_DEVTOOLS_GLOBAL_HOOK__ > "u" || typeof __REACT_DEVTOOLS_GLOBAL_HOOK__.checkDCE != "function"))
      try {
        __REACT_DEVTOOLS_GLOBAL_HOOK__.checkDCE(c);
      } catch (i) {
        console.error(i);
      }
  }
  return c(), ss.exports = jb(), ss.exports;
}
var hv;
function Hb() {
  if (hv) return Ou;
  hv = 1;
  var c = Db(), i = xs(), f = Nv();
  function r(e) {
    var t = "https://react.dev/errors/" + e;
    if (1 < arguments.length) {
      t += "?args[]=" + encodeURIComponent(arguments[1]);
      for (var l = 2; l < arguments.length; l++)
        t += "&args[]=" + encodeURIComponent(arguments[l]);
    }
    return "Minified React error #" + e + "; visit " + t + " for the full message or use the non-minified dev environment for full errors and additional helpful warnings.";
  }
  function b(e) {
    return !(!e || e.nodeType !== 1 && e.nodeType !== 9 && e.nodeType !== 11);
  }
  function T(e) {
    for (var t = e, l = t; l && !l.alternate; )
      t = l, (t.flags & 4098) !== 0 && (e = t.return), l = t.return;
    for (; t.return; ) t = t.return;
    return t.tag === 3 ? e : null;
  }
  function C(e) {
    if (e.tag === 13) {
      var t = e.memoizedState;
      if (t === null && (e = e.alternate, e !== null && (t = e.memoizedState)), t !== null) return t.dehydrated;
    }
    return null;
  }
  function R(e) {
    if (e.tag === 31) {
      var t = e.memoizedState;
      if (t === null && (e = e.alternate, e !== null && (t = e.memoizedState)), t !== null) return t.dehydrated;
    }
    return null;
  }
  function j(e) {
    if (T(e) !== e)
      throw Error(r(188));
  }
  function O(e) {
    var t = e.alternate;
    if (!t) {
      if (t = T(e), t === null) throw Error(r(188));
      return t !== e ? null : e;
    }
    for (var l = e, n = t; ; ) {
      var a = l.return;
      if (a === null) break;
      var u = a.alternate;
      if (u === null) {
        if (n = a.return, n !== null) {
          l = n;
          continue;
        }
        break;
      }
      if (a.child === u.child) {
        for (u = a.child; u; ) {
          if (u === l) return j(a), e;
          if (u === n) return j(a), t;
          u = u.sibling;
        }
        throw Error(r(188));
      }
      if (l.return !== n.return) l = a, n = u;
      else {
        for (var o = !1, s = a.child; s; ) {
          if (s === l) {
            o = !0, l = a, n = u;
            break;
          }
          if (s === n) {
            o = !0, n = a, l = u;
            break;
          }
          s = s.sibling;
        }
        if (!o) {
          for (s = u.child; s; ) {
            if (s === l) {
              o = !0, l = u, n = a;
              break;
            }
            if (s === n) {
              o = !0, n = u, l = a;
              break;
            }
            s = s.sibling;
          }
          if (!o) throw Error(r(189));
        }
      }
      if (l.alternate !== n) throw Error(r(190));
    }
    if (l.tag !== 3) throw Error(r(188));
    return l.stateNode.current === l ? e : t;
  }
  function U(e) {
    var t = e.tag;
    if (t === 5 || t === 26 || t === 27 || t === 6) return e;
    for (e = e.child; e !== null; ) {
      if (t = U(e), t !== null) return t;
      e = e.sibling;
    }
    return null;
  }
  function p(e, t, l, n, a, u) {
    for (; e !== null; ) {
      if ((e.tag === 5 || e.tag === 27 || e.tag === 6) && l(e, n, a, u) || (e.tag !== 22 || e.memoizedState === null) && (t || e.tag !== 5 && e.tag !== 27) && p(
        e.child,
        t,
        l,
        n,
        a,
        u
      ))
        return !0;
      e = e.sibling;
    }
    return !1;
  }
  function H(e) {
    for (e = e.return; e !== null; ) {
      if (e.tag === 3 || e.tag === 5 || e.tag === 27) return e;
      e = e.return;
    }
    return null;
  }
  function I(e) {
    var t = !1;
    for (e = e.return; e !== null && (e.tag === 4 && (t = !0), !(e.tag === 3 || e.tag === 5 || e.tag === 27)); )
      e = e.return;
    return t;
  }
  function $(e) {
    var t = [null, null], l = H(e);
    return l === null || re(
      t,
      e,
      l.child,
      { foundSelf: !1 }
    ), t;
  }
  function re(e, t, l, n) {
    for (; l !== null; ) {
      if (l === t) n.foundSelf = !0;
      else if (l.tag === 5 || l.tag === 27 || l.tag === 6) {
        if (n.foundSelf) return e[1] = l, !0;
        e[0] = l;
      } else if ((l.tag !== 22 || l.memoizedState === null) && re(
        e,
        t,
        l.child,
        n
      ))
        return !0;
      l = l.sibling;
    }
    return !1;
  }
  function Q(e) {
    switch (e.tag) {
      case 5:
      case 27:
      case 6:
        return e.stateNode;
      case 3:
        return e.stateNode.containerInfo;
      default:
        throw Error(r(559));
    }
  }
  var se = null, ee = null;
  function ge(e, t, l) {
    return e === l ? !0 : e === t ? (se = e, !0) : !1;
  }
  function ze(e, t, l) {
    return e === l ? (ee = e, !1) : e === t ? (ee !== null && (se = e), !0) : !1;
  }
  function Ee(e) {
    if (e === null) return null;
    do
      e = e === null ? null : e.return;
    while (e && e.tag !== 5 && e.tag !== 27 && e.tag !== 3);
    return e || null;
  }
  function De(e, t, l) {
    for (var n = 0, a = e; a; a = l(a)) n++;
    a = 0;
    for (var u = t; u; u = l(u)) a++;
    for (; 0 < n - a; ) e = l(e), n--;
    for (; 0 < a - n; ) t = l(t), a--;
    for (; n--; ) {
      if (e === t || t !== null && e === t.alternate)
        return e;
      e = l(e), t = l(t);
    }
    return null;
  }
  var le = Object.assign, k = /* @__PURE__ */ Symbol.for("react.element"), Ue = /* @__PURE__ */ Symbol.for("react.transitional.element"), qe = /* @__PURE__ */ Symbol.for("react.portal"), Ge = /* @__PURE__ */ Symbol.for("react.fragment"), Be = /* @__PURE__ */ Symbol.for("react.strict_mode"), mt = /* @__PURE__ */ Symbol.for("react.profiler"), at = /* @__PURE__ */ Symbol.for("react.consumer"), Ae = /* @__PURE__ */ Symbol.for("react.context"), X = /* @__PURE__ */ Symbol.for("react.forward_ref"), ae = /* @__PURE__ */ Symbol.for("react.suspense"), ce = /* @__PURE__ */ Symbol.for("react.suspense_list"), m = /* @__PURE__ */ Symbol.for("react.memo"), g = /* @__PURE__ */ Symbol.for("react.lazy"), q = /* @__PURE__ */ Symbol.for("react.activity"), G = /* @__PURE__ */ Symbol.for("react.legacy_hidden"), Y = /* @__PURE__ */ Symbol.for("react.memo_cache_sentinel"), d = /* @__PURE__ */ Symbol.for("react.view_transition"), v = /* @__PURE__ */ Symbol.for("react.recoverable"), _ = Symbol.iterator;
  function B(e) {
    return e === null || typeof e != "object" ? null : (e = _ && e[_] || e["@@iterator"], typeof e == "function" ? e : null);
  }
  var K = /* @__PURE__ */ Symbol.for("react.client.reference");
  function V(e) {
    if (e == null) return null;
    if (typeof e == "function")
      return e.$$typeof === K ? null : e.displayName || e.name || null;
    if (typeof e == "string") return e;
    switch (e) {
      case Ge:
        return "Fragment";
      case mt:
        return "Profiler";
      case Be:
        return "StrictMode";
      case ae:
        return "Suspense";
      case ce:
        return "SuspenseList";
      case q:
        return "Activity";
      case d:
        return "ViewTransition";
    }
    if (typeof e == "object")
      switch (e.$$typeof) {
        case qe:
          return "Portal";
        case Ae:
          return e.displayName || "Context";
        case at:
          return (e._context.displayName || "Context") + ".Consumer";
        case X:
          var t = e.render;
          return e = e.displayName, e || (e = t.displayName || t.name || "", e = e !== "" ? "ForwardRef(" + e + ")" : "ForwardRef"), e;
        case m:
          return t = e.displayName || null, t !== null ? t : V(e.type) || "Memo";
        case g:
          t = e._payload, e = e._init;
          try {
            return V(e(t));
          } catch {
          }
      }
    return null;
  }
  var ie = Array.isArray, J = i.__CLIENT_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE, ne = f.__DOM_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE, Le = {
    pending: !1,
    data: null,
    method: null,
    action: null
  }, kt = [], Ln = -1;
  function tl(e) {
    return { current: e };
  }
  function ut(e) {
    0 > Ln || (e.current = kt[Ln], kt[Ln] = null, Ln--);
  }
  function je(e, t) {
    Ln++, kt[Ln] = e.current, e.current = t;
  }
  var ll = tl(null), ja = tl(null), Dl = tl(null), ju = tl(null);
  function Hu(e, t) {
    switch (je(Dl, t), je(ja, e), je(ll, null), t.nodeType) {
      case 9:
      case 11:
        e = (e = t.documentElement) && (e = e.namespaceURI) ? vh(e) : 0;
        break;
      default:
        if (e = t.tagName, t = t.namespaceURI)
          t = vh(t), e = gh(t, e);
        else
          switch (e) {
            case "svg":
              e = 1;
              break;
            case "math":
              e = 2;
              break;
            default:
              e = 0;
          }
    }
    ut(ll), je(ll, e);
  }
  function Yn() {
    ut(ll), ut(ja), ut(Dl);
  }
  function _c(e) {
    var t = e.memoizedState;
    t !== null && (Aa._currentValue = t.memoizedState, je(ju, e)), t = ll.current;
    var l = gh(t, e.type);
    t !== l && (je(ja, e), je(ll, l));
  }
  function ku(e) {
    ja.current === e && (ut(ll), ut(ja)), ju.current === e && (ut(ju), Aa._currentValue = Le);
  }
  var zc, js;
  function jl(e) {
    if (zc === void 0)
      try {
        throw Error();
      } catch (l) {
        var t = l.stack.trim().match(/\n( *(at )?)/);
        zc = t && t[1] || "", js = -1 < l.stack.indexOf(`
    at`) ? " (<anonymous>)" : -1 < l.stack.indexOf("@") ? "@unknown:0:0" : "";
      }
    return `
` + zc + e + js;
  }
  var Cc = !1;
  function Ac(e, t) {
    if (!e || Cc) return "";
    Cc = !0;
    var l = Error.prepareStackTrace;
    Error.prepareStackTrace = void 0;
    try {
      var n = {
        DetermineComponentFrameRoot: function() {
          try {
            if (t) {
              var D = function() {
                throw Error();
              };
              if (Object.defineProperty(D.prototype, "props", {
                set: function() {
                  throw Error();
                }
              }), typeof Reflect == "object" && Reflect.construct) {
                try {
                  Reflect.construct(D, []);
                } catch (Z) {
                  var S = Z;
                }
                Reflect.construct(e, [], D);
              } else {
                try {
                  D.call();
                } catch (Z) {
                  S = Z;
                }
                D = !1;
                try {
                  var A = Object.getOwnPropertyDescriptor(
                    e.prototype,
                    "props"
                  );
                  Object.defineProperty(e.prototype, "props", {
                    configurable: !0,
                    set: function() {
                      throw Error();
                    }
                  }), D = !0, new e();
                } finally {
                  D && (A !== void 0 ? Object.defineProperty(e.prototype, "props", A) : delete e.prototype.props);
                }
              }
            } else {
              try {
                throw Error();
              } catch (Z) {
                S = Z;
              }
              (D = e()) && typeof D.catch == "function" && D.catch(function() {
              });
            }
          } catch (Z) {
            if (Z && S && typeof Z.stack == "string")
              return [Z.stack, S.stack];
          }
          return [null, null];
        }
      };
      n.DetermineComponentFrameRoot.displayName = "DetermineComponentFrameRoot";
      var a = Object.getOwnPropertyDescriptor(
        n.DetermineComponentFrameRoot,
        "name"
      );
      a && a.configurable && Object.defineProperty(
        n.DetermineComponentFrameRoot,
        "name",
        { value: "DetermineComponentFrameRoot" }
      );
      var u = n.DetermineComponentFrameRoot(), o = u[0], s = u[1];
      if (o && s) {
        var h = o.split(`
`), x = s.split(`
`);
        for (a = n = 0; n < h.length && !h[n].includes("DetermineComponentFrameRoot"); )
          n++;
        for (; a < x.length && !x[a].includes(
          "DetermineComponentFrameRoot"
        ); )
          a++;
        if (n === h.length || a === x.length)
          for (n = h.length - 1, a = x.length - 1; 1 <= n && 0 <= a && h[n] !== x[a]; )
            a--;
        for (; 1 <= n && 0 <= a; n--, a--)
          if (h[n] !== x[a]) {
            if (n !== 1 || a !== 1)
              do
                if (n--, a--, 0 > a || h[n] !== x[a]) {
                  var N = `
` + h[n].replace(" at new ", " at ");
                  return e.displayName && N.includes("<anonymous>") && (N = N.replace("<anonymous>", e.displayName)), N;
                }
              while (1 <= n && 0 <= a);
            break;
          }
      }
    } finally {
      Cc = !1, Error.prepareStackTrace = l;
    }
    return (l = e ? e.displayName || e.name : "") ? jl(l) : "";
  }
  function Rg(e, t) {
    switch (e.tag) {
      case 26:
      case 27:
      case 5:
        return jl(e.type);
      case 16:
        return jl("Lazy");
      case 13:
        return e.child !== t && t !== null ? jl("Suspense Fallback") : jl("Suspense");
      case 19:
        return jl("SuspenseList");
      case 0:
      case 15:
        return Ac(e.type, !1);
      case 11:
        return Ac(e.type.render, !1);
      case 1:
        return Ac(e.type, !0);
      case 31:
        return jl("Activity");
      case 30:
        return jl("ViewTransition");
      default:
        return "";
    }
  }
  function Hs(e) {
    try {
      var t = "", l = null;
      do
        t += Rg(e, l), l = e, e = e.return;
      while (e);
      return t;
    } catch (n) {
      return `
Error generating stack: ` + n.message + `
` + n.stack;
    }
  }
  var Nc = Object.prototype.hasOwnProperty, wc = c.unstable_scheduleCallback, Oc = c.unstable_cancelCallback, Ug = c.unstable_shouldYield, Mg = c.unstable_requestPaint, zt = c.unstable_now, Dg = c.unstable_getCurrentPriorityLevel, ks = c.unstable_ImmediatePriority, Bs = c.unstable_UserBlockingPriority, Bu = c.unstable_NormalPriority, jg = c.unstable_LowPriority, Ls = c.unstable_IdlePriority, Hg = c.log, kg = c.unstable_setDisableYieldValue, Ha = null, Ct = null;
  function Hl(e) {
    if (typeof Hg == "function" && kg(e), Ct && typeof Ct.setStrictMode == "function")
      try {
        Ct.setStrictMode(Ha, e);
      } catch {
      }
  }
  var At = Math.clz32 ? Math.clz32 : Yg, Bg = Math.log, Lg = Math.LN2;
  function Yg(e) {
    return e >>>= 0, e === 0 ? 32 : 31 - (Bg(e) / Lg | 0) | 0;
  }
  var Lu = 256, Yu = 262144, qu = 4194304;
  function dn(e) {
    var t = e & 42;
    if (t !== 0) return t;
    switch (e & -e) {
      case 1:
        return 1;
      case 2:
        return 2;
      case 4:
        return 4;
      case 8:
        return 8;
      case 16:
        return 16;
      case 32:
        return 32;
      case 64:
        return 64;
      case 128:
        return 128;
      case 256:
      case 512:
      case 1024:
      case 2048:
      case 4096:
      case 8192:
      case 16384:
      case 32768:
      case 65536:
      case 131072:
        return e & -e;
      case 262144:
      case 524288:
      case 1048576:
      case 2097152:
        return e & 3932160;
      case 4194304:
      case 8388608:
      case 16777216:
      case 33554432:
        return e & 62914560;
      case 67108864:
        return 67108864;
      case 134217728:
        return 134217728;
      case 268435456:
        return 268435456;
      case 536870912:
        return 536870912;
      case 1073741824:
        return 0;
      default:
        return e;
    }
  }
  function Gu(e, t, l) {
    var n = e.pendingLanes;
    if (n === 0) return 0;
    var a = 0, u = e.suspendedLanes, o = e.pingedLanes;
    e = e.warmLanes;
    var s = n & 134217727;
    return s !== 0 ? (n = s & ~u, n !== 0 ? a = dn(n) : (o &= s, o !== 0 ? a = dn(o) : l || (l = s & ~e, l !== 0 && (a = dn(l))))) : (s = n & ~u, s !== 0 ? a = dn(s) : o !== 0 ? a = dn(o) : l || (l = n & ~e, l !== 0 && (a = dn(l)))), a === 0 ? 0 : t !== 0 && t !== a && (t & u) === 0 && (u = a & -a, l = t & -t, u >= l || u === 32 && (l & 4194048) !== 0) ? t : a;
  }
  function ka(e, t) {
    return (e.pendingLanes & ~(e.suspendedLanes & ~e.pingedLanes) & t) === 0;
  }
  function Ys(e, t) {
    (t & 8) !== 0 && (t |= t & 32);
    var l = e.entangledLanes;
    if (l !== 0)
      for (e = e.entanglements, l &= t; 0 < l; ) {
        var n = 31 - At(l), a = 1 << n;
        t |= e[n], l &= ~a;
      }
    return t;
  }
  function qg(e, t) {
    switch (e) {
      case 1:
      case 2:
      case 4:
      case 8:
      case 64:
        return t + 250;
      case 16:
      case 32:
      case 128:
      case 256:
      case 512:
      case 1024:
      case 2048:
      case 4096:
      case 8192:
      case 16384:
      case 32768:
      case 65536:
      case 131072:
      case 262144:
      case 524288:
      case 1048576:
      case 2097152:
        return t + 5e3;
      case 4194304:
      case 8388608:
      case 16777216:
      case 33554432:
        return -1;
      case 67108864:
      case 134217728:
      case 268435456:
      case 536870912:
      case 1073741824:
        return -1;
      default:
        return -1;
    }
  }
  function qs() {
    var e = qu;
    return qu <<= 1, (qu & 62914560) === 0 && (qu = 4194304), e;
  }
  function Rc(e) {
    for (var t = [], l = 0; 31 > l; l++) t.push(e);
    return t;
  }
  function Ba(e, t) {
    e.pendingLanes |= t, t !== 268435456 && (e.suspendedLanes = 0, e.pingedLanes = 0, e.warmLanes = 0);
  }
  function Gg(e, t, l, n, a, u) {
    var o = e.pendingLanes;
    e.pendingLanes = l, e.suspendedLanes = 0, e.pingedLanes = 0, e.warmLanes = 0, e.expiredLanes &= l, e.entangledLanes &= l, e.errorRecoveryDisabledLanes &= l, e.shellSuspendCounter = 0;
    var s = e.entanglements, h = e.expirationTimes, x = e.hiddenUpdates;
    for (l = o & ~l; 0 < l; ) {
      var N = 31 - At(l), D = 1 << N;
      s[N] = 0, h[N] = -1;
      var S = x[N];
      if (S !== null)
        for (x[N] = null, N = 0; N < S.length; N++) {
          var A = S[N];
          A !== null && (A.lane &= -536870913);
        }
      l &= ~D;
    }
    n !== 0 && Gs(e, n, 0), u !== 0 && a === 0 && e.tag !== 0 && (e.suspendedLanes |= u & ~(o & ~t));
  }
  function Gs(e, t, l) {
    e.pendingLanes |= t, e.suspendedLanes &= ~t;
    var n = 31 - At(t);
    e.entangledLanes |= t, e.entanglements[n] = e.entanglements[n] | 1073741824 | l & 261930;
  }
  function Vs(e, t) {
    var l = e.entangledLanes |= t;
    for (e = e.entanglements; l; ) {
      var n = 31 - At(l), a = 1 << n;
      a & t | e[n] & t && (e[n] |= t), l &= ~a;
    }
  }
  function Xs(e, t) {
    var l = t & -t;
    return l = (l & 42) !== 0 ? 1 : Uc(l), (l & (e.suspendedLanes | t)) !== 0 ? 0 : l;
  }
  function Uc(e) {
    switch (e) {
      case 2:
        e = 1;
        break;
      case 8:
        e = 4;
        break;
      case 32:
        e = 16;
        break;
      case 256:
      case 512:
      case 1024:
      case 2048:
      case 4096:
      case 8192:
      case 16384:
      case 32768:
      case 65536:
      case 131072:
      case 262144:
      case 524288:
      case 1048576:
      case 2097152:
      case 4194304:
      case 8388608:
      case 16777216:
      case 33554432:
        e = 128;
        break;
      case 268435456:
        e = 134217728;
        break;
      default:
        e = 0;
    }
    return e;
  }
  function Mc(e) {
    return e &= -e, 2 < e ? 8 < e ? (e & 134217727) !== 0 ? 32 : 268435456 : 8 : 2;
  }
  function Qs() {
    var e = ne.p;
    return e !== 0 ? e : (e = window.event, e === void 0 ? 32 : Ph(e.type));
  }
  function Zs(e, t) {
    var l = ne.p;
    try {
      return ne.p = e, t();
    } finally {
      ne.p = l;
    }
  }
  var vl = Math.random().toString(36).slice(2), it = "__reactFiber$" + vl, pt = "__reactProps$" + vl, qn = "__reactContainer$" + vl, Ks = "__reactEvents$" + vl, Vg = "__reactListeners$" + vl, Xg = "__reactHandles$" + vl, Js = "__reactResources$" + vl, La = "__reactMarker$" + vl, Vu = "__reactLoad$" + vl;
  function Xu(e) {
    delete e[it], delete e[pt], delete e[Vg], delete e[Xg];
  }
  function mn(e) {
    var t;
    if (t = e[it]) return t;
    for (var l = e.parentNode; l; ) {
      if (t = l[qn] || l[it]) {
        if (l = t.alternate, t.child !== null || l !== null && l.child !== null)
          for (e = Mh(e); e !== null; ) {
            if (l = e[it]) return l;
            e = Mh(e);
          }
        return t;
      }
      e = l, l = e.parentNode;
    }
    return null;
  }
  function Gn(e) {
    if (e = e[it] || e[qn]) {
      var t = e.tag;
      if (t === 5 || t === 6 || t === 13 || t === 31 || t === 26 || t === 27 || t === 3)
        return e;
    }
    return null;
  }
  function Ya(e) {
    var t = e.tag;
    if (t === 5 || t === 26 || t === 27 || t === 6) return e.stateNode;
    throw Error(r(33));
  }
  function Vn(e) {
    var t = e[Js];
    return t || (t = e[Js] = { hoistableStyles: /* @__PURE__ */ new Map(), hoistableScripts: /* @__PURE__ */ new Map() }), t;
  }
  function et(e) {
    e[La] = !0;
  }
  function Is(e) {
    e[Vu] = void 0;
  }
  var $s = /* @__PURE__ */ new Set(), Fs = {};
  function hn(e, t) {
    Xn(e, t), Xn(e + "Capture", t);
  }
  function Xn(e, t) {
    for (Fs[e] = t, e = 0; e < t.length; e++)
      $s.add(t[e]);
  }
  var Qg = RegExp(
    "^[:A-Z_a-z\\u00C0-\\u00D6\\u00D8-\\u00F6\\u00F8-\\u02FF\\u0370-\\u037D\\u037F-\\u1FFF\\u200C-\\u200D\\u2070-\\u218F\\u2C00-\\u2FEF\\u3001-\\uD7FF\\uF900-\\uFDCF\\uFDF0-\\uFFFD][:A-Z_a-z\\u00C0-\\u00D6\\u00D8-\\u00F6\\u00F8-\\u02FF\\u0370-\\u037D\\u037F-\\u1FFF\\u200C-\\u200D\\u2070-\\u218F\\u2C00-\\u2FEF\\u3001-\\uD7FF\\uF900-\\uFDCF\\uFDF0-\\uFFFD\\-.0-9\\u00B7\\u0300-\\u036F\\u203F-\\u2040]*$"
  ), Ws = {}, Ps = {};
  function Zg(e) {
    return Nc.call(Ps, e) ? !0 : Nc.call(Ws, e) ? !1 : Qg.test(e) ? Ps[e] = !0 : (Ws[e] = !0, !1);
  }
  var Te = !1;
  function ef() {
    var e = Te;
    return Te = !1, e;
  }
  function Qu(e, t, l) {
    if (Zg(t))
      if (l === null) e.removeAttribute(t);
      else {
        switch (typeof l) {
          case "undefined":
          case "function":
          case "symbol":
            e.removeAttribute(t);
            return;
          case "boolean":
            var n = t.toLowerCase().slice(0, 5);
            if (n !== "data-" && n !== "aria-") {
              e.removeAttribute(t);
              return;
            }
        }
        e.setAttribute(t, l);
      }
  }
  function Zu(e, t, l) {
    if (l === null) e.removeAttribute(t);
    else {
      switch (typeof l) {
        case "undefined":
        case "function":
        case "symbol":
        case "boolean":
          e.removeAttribute(t);
          return;
      }
      e.setAttribute(t, l);
    }
  }
  function gl(e, t, l, n) {
    if (n === null) e.removeAttribute(l);
    else {
      switch (typeof n) {
        case "undefined":
        case "function":
        case "symbol":
        case "boolean":
          e.removeAttribute(l);
          return;
      }
      e.setAttributeNS(t, l, n);
    }
  }
  function Nt(e) {
    switch (typeof e) {
      case "bigint":
      case "boolean":
      case "number":
      case "string":
      case "undefined":
        return e;
      case "object":
        return e;
      default:
        return "";
    }
  }
  function tf(e) {
    var t = e.type;
    return (e = e.nodeName) && e.toLowerCase() === "input" && (t === "checkbox" || t === "radio");
  }
  function Kg(e, t, l) {
    var n = Object.getOwnPropertyDescriptor(
      e.constructor.prototype,
      t
    );
    if (!e.hasOwnProperty(t) && typeof n < "u" && typeof n.get == "function" && typeof n.set == "function") {
      var a = n.get, u = n.set;
      return Object.defineProperty(e, t, {
        configurable: !0,
        get: function() {
          return a.call(this);
        },
        set: function(o) {
          l = "" + o, u.call(this, o);
        }
      }), Object.defineProperty(e, t, {
        enumerable: n.enumerable
      }), {
        getValue: function() {
          return l;
        },
        setValue: function(o) {
          l = "" + o;
        },
        stopTracking: function() {
          e._valueTracker = null, delete e[t];
        }
      };
    }
  }
  function Dc(e) {
    if (!e._valueTracker) {
      var t = tf(e) ? "checked" : "value";
      e._valueTracker = Kg(
        e,
        t,
        "" + e[t]
      );
    }
  }
  function lf(e) {
    if (!e) return !1;
    var t = e._valueTracker;
    if (!t) return !0;
    var l = t.getValue(), n = "";
    return e && (n = tf(e) ? e.checked ? "true" : "false" : e.value), e = n, e !== l ? (t.setValue(e), !0) : !1;
  }
  var Jg = /[\n"\\]/g;
  function Bt(e) {
    return e.replace(
      Jg,
      function(t) {
        return "\\" + t.charCodeAt(0).toString(16) + " ";
      }
    );
  }
  function jc(e, t, l, n, a, u, o, s) {
    e.name = "", o != null && typeof o != "function" && typeof o != "symbol" && typeof o != "boolean" ? e.type = o : e.removeAttribute("type"), t != null ? o === "number" ? (t === 0 && e.value === "" || e.value != t) && (e.value = "" + Nt(t)) : e.value !== "" + Nt(t) && (e.value = "" + Nt(t)) : o !== "submit" && o !== "reset" || e.removeAttribute("value"), t != null ? o === "number" && e.value == t ? Hc(e, Nt(e.value)) : Hc(e, Nt(t)) : l != null ? Hc(e, Nt(l)) : n != null && e.removeAttribute("value"), a == null && u != null && (e.defaultChecked = !!u), a != null && (e.checked = a && typeof a != "function" && typeof a != "symbol"), s != null && typeof s != "function" && typeof s != "symbol" && typeof s != "boolean" ? e.name = "" + Nt(s) : e.removeAttribute("name");
  }
  function nf(e, t, l, n, a, u, o, s) {
    if (u != null && typeof u != "function" && typeof u != "symbol" && typeof u != "boolean" && (e.type = u), t != null || l != null) {
      if (!(u !== "submit" && u !== "reset" || t != null)) {
        Dc(e);
        return;
      }
      l = l != null ? "" + Nt(l) : "", t = t != null ? "" + Nt(t) : l, s || t === e.value || (e.value = t), e.defaultValue = t;
    }
    n = n ?? a, n = typeof n != "function" && typeof n != "symbol" && !!n, e.checked = s ? e.checked : !!n, e.defaultChecked = !!n, o != null && typeof o != "function" && typeof o != "symbol" && typeof o != "boolean" && (e.name = o), Dc(e);
  }
  function Hc(e, t) {
    e.defaultValue !== "" + t && (e.defaultValue = "" + t);
  }
  function Qn(e, t, l, n) {
    if (e = e.options, t) {
      t = {};
      for (var a = 0; a < l.length; a++)
        t["$" + l[a]] = !0;
      for (l = 0; l < e.length; l++)
        a = t.hasOwnProperty("$" + e[l].value), e[l].selected !== a && (e[l].selected = a), a && n && (e[l].defaultSelected = !0);
    } else {
      for (l = "" + Nt(l), t = null, a = 0; a < e.length; a++) {
        if (e[a].value === l) {
          e[a].selected = !0, n && (e[a].defaultSelected = !0);
          return;
        }
        t !== null || e[a].disabled || (t = e[a]);
      }
      t !== null && (t.selected = !0);
    }
  }
  function af(e, t, l) {
    if (t != null && (t = "" + Nt(t), t !== e.value && (e.value = t), l == null)) {
      e.defaultValue !== t && (e.defaultValue = t);
      return;
    }
    e.defaultValue = l != null ? "" + Nt(l) : "";
  }
  function uf(e, t, l, n) {
    if (t == null) {
      if (n != null) {
        if (l != null) throw Error(r(92));
        if (ie(n)) {
          if (1 < n.length) throw Error(r(93));
          n = n[0];
        }
        l = n;
      }
      l == null && (l = ""), t = l;
    }
    l = Nt(t), e.defaultValue = l, n = e.textContent, n === l && n !== "" && n !== null && (e.value = n), Dc(e);
  }
  function Zn(e, t) {
    if (t) {
      var l = e.firstChild;
      if (l && l === e.lastChild && l.nodeType === 3) {
        l.nodeValue = t;
        return;
      }
    }
    e.textContent = t;
  }
  var Ig = new Set(
    "animationIterationCount aspectRatio borderImageOutset borderImageSlice borderImageWidth boxFlex boxFlexGroup boxOrdinalGroup columnCount columns flex flexGrow flexPositive flexShrink flexNegative flexOrder gridArea gridRow gridRowEnd gridRowSpan gridRowStart gridColumn gridColumnEnd gridColumnSpan gridColumnStart fontWeight lineClamp lineHeight opacity order orphans scale tabSize widows zIndex zoom fillOpacity floodOpacity stopOpacity strokeDasharray strokeDashoffset strokeMiterlimit strokeOpacity strokeWidth MozAnimationIterationCount MozBoxFlex MozBoxFlexGroup MozLineClamp msAnimationIterationCount msFlex msZoom msFlexGrow msFlexNegative msFlexOrder msFlexPositive msFlexShrink msGridColumn msGridColumnSpan msGridRow msGridRowSpan WebkitAnimationIterationCount WebkitBoxFlex WebKitBoxFlexGroup WebkitBoxOrdinalGroup WebkitColumnCount WebkitColumns WebkitFlex WebkitFlexGrow WebkitFlexPositive WebkitFlexShrink WebkitLineClamp".split(
      " "
    )
  );
  function cf(e, t, l) {
    var n = t.indexOf("--") === 0;
    l == null || typeof l == "boolean" || l === "" ? n ? e.setProperty(t, "") : t === "float" ? e.cssFloat = "" : e[t] = "" : n ? e.setProperty(t, l) : typeof l != "number" || l === 0 || Ig.has(t) ? t === "float" ? e.cssFloat = l : e[t] = ("" + l).trim() : e[t] = l + "px";
  }
  function of(e, t, l) {
    if (t != null && typeof t != "object")
      throw Error(r(62));
    if (e = e.style, l != null) {
      for (var n in l)
        !l.hasOwnProperty(n) || t != null && t.hasOwnProperty(n) || (n.indexOf("--") === 0 ? e.setProperty(n, "") : n === "float" ? e.cssFloat = "" : e[n] = "", Te = !0);
      for (var a in t)
        n = t[a], t.hasOwnProperty(a) && l[a] !== n && (cf(e, a, n), Te = !0);
    } else
      for (var u in t)
        t.hasOwnProperty(u) && cf(e, u, t[u]);
  }
  function kc(e) {
    if (e.indexOf("-") === -1) return !1;
    switch (e) {
      case "annotation-xml":
      case "color-profile":
      case "font-face":
      case "font-face-src":
      case "font-face-uri":
      case "font-face-format":
      case "font-face-name":
      case "missing-glyph":
        return !1;
      default:
        return !0;
    }
  }
  var $g = /* @__PURE__ */ new Map([
    ["acceptCharset", "accept-charset"],
    ["htmlFor", "for"],
    ["httpEquiv", "http-equiv"],
    ["crossOrigin", "crossorigin"],
    ["accentHeight", "accent-height"],
    ["alignmentBaseline", "alignment-baseline"],
    ["arabicForm", "arabic-form"],
    ["baselineShift", "baseline-shift"],
    ["capHeight", "cap-height"],
    ["clipPath", "clip-path"],
    ["clipRule", "clip-rule"],
    ["colorInterpolation", "color-interpolation"],
    ["colorInterpolationFilters", "color-interpolation-filters"],
    ["colorProfile", "color-profile"],
    ["colorRendering", "color-rendering"],
    ["dominantBaseline", "dominant-baseline"],
    ["enableBackground", "enable-background"],
    ["fillOpacity", "fill-opacity"],
    ["fillRule", "fill-rule"],
    ["floodColor", "flood-color"],
    ["floodOpacity", "flood-opacity"],
    ["fontFamily", "font-family"],
    ["fontSize", "font-size"],
    ["fontSizeAdjust", "font-size-adjust"],
    ["fontStretch", "font-stretch"],
    ["fontStyle", "font-style"],
    ["fontVariant", "font-variant"],
    ["fontWeight", "font-weight"],
    ["glyphName", "glyph-name"],
    ["glyphOrientationHorizontal", "glyph-orientation-horizontal"],
    ["glyphOrientationVertical", "glyph-orientation-vertical"],
    ["horizAdvX", "horiz-adv-x"],
    ["horizOriginX", "horiz-origin-x"],
    ["imageRendering", "image-rendering"],
    ["letterSpacing", "letter-spacing"],
    ["lightingColor", "lighting-color"],
    ["markerEnd", "marker-end"],
    ["markerMid", "marker-mid"],
    ["markerStart", "marker-start"],
    ["maskType", "mask-type"],
    ["overlinePosition", "overline-position"],
    ["overlineThickness", "overline-thickness"],
    ["paintOrder", "paint-order"],
    ["panose-1", "panose-1"],
    ["pointerEvents", "pointer-events"],
    ["renderingIntent", "rendering-intent"],
    ["shapeRendering", "shape-rendering"],
    ["stopColor", "stop-color"],
    ["stopOpacity", "stop-opacity"],
    ["strikethroughPosition", "strikethrough-position"],
    ["strikethroughThickness", "strikethrough-thickness"],
    ["strokeDasharray", "stroke-dasharray"],
    ["strokeDashoffset", "stroke-dashoffset"],
    ["strokeLinecap", "stroke-linecap"],
    ["strokeLinejoin", "stroke-linejoin"],
    ["strokeMiterlimit", "stroke-miterlimit"],
    ["strokeOpacity", "stroke-opacity"],
    ["strokeWidth", "stroke-width"],
    ["textAnchor", "text-anchor"],
    ["textDecoration", "text-decoration"],
    ["textRendering", "text-rendering"],
    ["transformOrigin", "transform-origin"],
    ["underlinePosition", "underline-position"],
    ["underlineThickness", "underline-thickness"],
    ["unicodeBidi", "unicode-bidi"],
    ["unicodeRange", "unicode-range"],
    ["unitsPerEm", "units-per-em"],
    ["vAlphabetic", "v-alphabetic"],
    ["vHanging", "v-hanging"],
    ["vIdeographic", "v-ideographic"],
    ["vMathematical", "v-mathematical"],
    ["vectorEffect", "vector-effect"],
    ["vertAdvY", "vert-adv-y"],
    ["vertOriginX", "vert-origin-x"],
    ["vertOriginY", "vert-origin-y"],
    ["wordSpacing", "word-spacing"],
    ["writingMode", "writing-mode"],
    ["xmlnsXlink", "xmlns:xlink"],
    ["xHeight", "x-height"]
  ]), Fg = /^[\u0000-\u001F ]*j[\r\n\t]*a[\r\n\t]*v[\r\n\t]*a[\r\n\t]*s[\r\n\t]*c[\r\n\t]*r[\r\n\t]*i[\r\n\t]*p[\r\n\t]*t[\r\n\t]*:/i;
  function Ku(e) {
    return Fg.test("" + e) ? "javascript:throw new Error('React has blocked a javascript: URL as a security precaution.')" : e;
  }
  function nl() {
  }
  var Bc = null;
  function Lc(e) {
    return e = e.target || e.srcElement || window, e.correspondingUseElement && (e = e.correspondingUseElement), e.nodeType === 3 ? e.parentNode : e;
  }
  var Kn = null, Jn = null;
  function rf(e) {
    var t = Gn(e);
    if (t && (e = t.stateNode)) {
      var l = e[pt] || null;
      e: switch (e = t.stateNode, t.type) {
        case "input":
          if (jc(
            e,
            l.value,
            l.defaultValue,
            l.defaultValue,
            l.checked,
            l.defaultChecked,
            l.type,
            l.name
          ), t = l.name, l.type === "radio" && t != null) {
            for (l = e; l.parentNode; ) l = l.parentNode;
            for (l = l.querySelectorAll(
              'input[name="' + Bt(
                "" + t
              ) + '"][type="radio"]'
            ), t = 0; t < l.length; t++) {
              var n = l[t];
              if (n !== e && n.form === e.form) {
                var a = n[pt] || null;
                if (!a) throw Error(r(90));
                jc(
                  n,
                  a.value,
                  a.defaultValue,
                  a.defaultValue,
                  a.checked,
                  a.defaultChecked,
                  a.type,
                  a.name
                );
              }
            }
            for (t = 0; t < l.length; t++)
              n = l[t], n.form === e.form && lf(n);
          }
          break e;
        case "textarea":
          af(e, l.value, l.defaultValue);
          break e;
        case "select":
          t = l.value, t != null && Qn(e, !!l.multiple, t, !1);
      }
    }
  }
  var Yc = !1;
  function sf(e, t, l) {
    if (Yc) return e(t, l);
    Yc = !0;
    try {
      var n = e(t);
      return n;
    } finally {
      if (Yc = !1, (Kn !== null || Jn !== null) && (Ki(), Kn && (t = Kn, e = Jn, Jn = Kn = null, rf(t), e)))
        for (t = 0; t < e.length; t++) rf(e[t]);
    }
  }
  function qa(e, t) {
    var l = e.stateNode;
    if (l === null) return null;
    var n = l[pt] || null;
    if (n === null) return null;
    l = n[t];
    e: switch (t) {
      case "onClick":
      case "onClickCapture":
      case "onDoubleClick":
      case "onDoubleClickCapture":
      case "onMouseDown":
      case "onMouseDownCapture":
      case "onMouseMove":
      case "onMouseMoveCapture":
      case "onMouseUp":
      case "onMouseUpCapture":
      case "onMouseEnter":
        (n = !n.disabled) || (e = e.type, n = !(e === "button" || e === "input" || e === "select" || e === "textarea")), e = !n;
        break e;
      default:
        e = !1;
    }
    if (e) return null;
    if (l && typeof l != "function")
      throw Error(
        r(231, t, typeof l)
      );
    return l;
  }
  var yl = !(typeof window > "u" || typeof window.document > "u" || typeof window.document.createElement > "u"), qc = !1;
  if (yl)
    try {
      var Ga = {};
      Object.defineProperty(Ga, "passive", {
        get: function() {
          qc = !0;
        }
      }), window.addEventListener("test", Ga, Ga), window.removeEventListener("test", Ga, Ga);
    } catch {
      qc = !1;
    }
  var kl = null, Gc = null, Ju = null;
  function ff() {
    if (Ju) return Ju;
    var e, t = Gc, l = t.length, n, a = "value" in kl ? kl.value : kl.textContent, u = a.length;
    for (e = 0; e < l && t[e] === a[e]; e++) ;
    var o = l - e;
    for (n = 1; n <= o && t[l - n] === a[u - n]; n++) ;
    return Ju = a.slice(e, 1 < n ? 1 - n : void 0);
  }
  function Iu(e) {
    var t = e.keyCode;
    return "charCode" in e ? (e = e.charCode, e === 0 && t === 13 && (e = 13)) : e = t, e === 10 && (e = 13), 32 <= e || e === 13 ? e : 0;
  }
  function $u() {
    return !0;
  }
  function df() {
    return !1;
  }
  function vt(e) {
    function t(l, n, a, u, o) {
      this._reactName = l, this._targetInst = a, this.type = n, this.nativeEvent = u, this.target = o, this.currentTarget = null;
      for (var s in e)
        e.hasOwnProperty(s) && (l = e[s], this[s] = l ? l(u) : u[s]);
      return this.isDefaultPrevented = (u.defaultPrevented != null ? u.defaultPrevented : u.returnValue === !1) ? $u : df, this.isPropagationStopped = df, this;
    }
    return le(t.prototype, {
      preventDefault: function() {
        this.defaultPrevented = !0;
        var l = this.nativeEvent;
        l && (l.preventDefault ? l.preventDefault() : typeof l.returnValue != "unknown" && (l.returnValue = !1), this.isDefaultPrevented = $u);
      },
      stopPropagation: function() {
        var l = this.nativeEvent;
        l && (l.stopPropagation ? l.stopPropagation() : typeof l.cancelBubble != "unknown" && (l.cancelBubble = !0), this.isPropagationStopped = $u);
      },
      persist: function() {
      },
      isPersistent: $u
    }), t;
  }
  var Bl = {
    eventPhase: 0,
    bubbles: 0,
    cancelable: 0,
    timeStamp: function(e) {
      return e.timeStamp || Date.now();
    },
    defaultPrevented: 0,
    isTrusted: 0
  }, Fu = vt(Bl), Va = le({}, Bl, { view: 0, detail: 0 }), Wg = vt(Va), Vc, Xc, Xa, Wu = le({}, Va, {
    screenX: 0,
    screenY: 0,
    clientX: 0,
    clientY: 0,
    pageX: 0,
    pageY: 0,
    ctrlKey: 0,
    shiftKey: 0,
    altKey: 0,
    metaKey: 0,
    getModifierState: Zc,
    button: 0,
    buttons: 0,
    relatedTarget: function(e) {
      return e.relatedTarget === void 0 ? e.fromElement === e.srcElement ? e.toElement : e.fromElement : e.relatedTarget;
    },
    movementX: function(e) {
      return "movementX" in e ? e.movementX : (e !== Xa && (Xa && e.type === "mousemove" ? (Vc = e.screenX - Xa.screenX, Xc = e.screenY - Xa.screenY) : Xc = Vc = 0, Xa = e), Vc);
    },
    movementY: function(e) {
      return "movementY" in e ? e.movementY : Xc;
    }
  }), mf = vt(Wu), Pg = le({}, Wu, { dataTransfer: 0 }), ey = vt(Pg), ty = le({}, Va, { relatedTarget: 0 }), Qc = vt(ty), ly = le({}, Bl, {
    animationName: 0,
    elapsedTime: 0,
    pseudoElement: 0
  }), ny = vt(ly), ay = le({}, Bl, {
    clipboardData: function(e) {
      return "clipboardData" in e ? e.clipboardData : window.clipboardData;
    }
  }), uy = vt(ay), iy = le({}, Bl, { data: 0 }), hf = vt(iy), cy = {
    Esc: "Escape",
    Spacebar: " ",
    Left: "ArrowLeft",
    Up: "ArrowUp",
    Right: "ArrowRight",
    Down: "ArrowDown",
    Del: "Delete",
    Win: "OS",
    Menu: "ContextMenu",
    Apps: "ContextMenu",
    Scroll: "ScrollLock",
    MozPrintableKey: "Unidentified"
  }, oy = {
    8: "Backspace",
    9: "Tab",
    12: "Clear",
    13: "Enter",
    16: "Shift",
    17: "Control",
    18: "Alt",
    19: "Pause",
    20: "CapsLock",
    27: "Escape",
    32: " ",
    33: "PageUp",
    34: "PageDown",
    35: "End",
    36: "Home",
    37: "ArrowLeft",
    38: "ArrowUp",
    39: "ArrowRight",
    40: "ArrowDown",
    45: "Insert",
    46: "Delete",
    112: "F1",
    113: "F2",
    114: "F3",
    115: "F4",
    116: "F5",
    117: "F6",
    118: "F7",
    119: "F8",
    120: "F9",
    121: "F10",
    122: "F11",
    123: "F12",
    144: "NumLock",
    145: "ScrollLock",
    224: "Meta"
  }, ry = {
    Alt: "altKey",
    Control: "ctrlKey",
    Meta: "metaKey",
    Shift: "shiftKey"
  };
  function sy(e) {
    var t = this.nativeEvent;
    return t.getModifierState ? t.getModifierState(e) : (e = ry[e]) ? !!t[e] : !1;
  }
  function Zc() {
    return sy;
  }
  var fy = le({}, Va, {
    key: function(e) {
      if (e.key) {
        var t = cy[e.key] || e.key;
        if (t !== "Unidentified") return t;
      }
      return e.type === "keypress" ? (e = Iu(e), e === 13 ? "Enter" : String.fromCharCode(e)) : e.type === "keydown" || e.type === "keyup" ? oy[e.keyCode] || "Unidentified" : "";
    },
    code: 0,
    location: 0,
    ctrlKey: 0,
    shiftKey: 0,
    altKey: 0,
    metaKey: 0,
    repeat: 0,
    locale: 0,
    getModifierState: Zc,
    charCode: function(e) {
      return e.type === "keypress" ? Iu(e) : 0;
    },
    keyCode: function(e) {
      return e.type === "keydown" || e.type === "keyup" ? e.keyCode : 0;
    },
    which: function(e) {
      return e.type === "keypress" ? Iu(e) : e.type === "keydown" || e.type === "keyup" ? e.keyCode : 0;
    }
  }), dy = vt(fy), my = le({}, Wu, {
    pointerId: 0,
    width: 0,
    height: 0,
    pressure: 0,
    tangentialPressure: 0,
    tiltX: 0,
    tiltY: 0,
    twist: 0,
    pointerType: 0,
    isPrimary: 0
  }), vf = vt(my), hy = le({}, Bl, { submitter: 0 }), vy = vt(hy), gy = le({}, Va, {
    touches: 0,
    targetTouches: 0,
    changedTouches: 0,
    altKey: 0,
    metaKey: 0,
    ctrlKey: 0,
    shiftKey: 0,
    getModifierState: Zc
  }), yy = vt(gy), by = le({}, Bl, {
    propertyName: 0,
    elapsedTime: 0,
    pseudoElement: 0
  }), py = vt(by), Sy = le({}, Wu, {
    deltaX: function(e) {
      return "deltaX" in e ? e.deltaX : "wheelDeltaX" in e ? -e.wheelDeltaX : 0;
    },
    deltaY: function(e) {
      return "deltaY" in e ? e.deltaY : "wheelDeltaY" in e ? -e.wheelDeltaY : "wheelDelta" in e ? -e.wheelDelta : 0;
    },
    deltaZ: 0,
    deltaMode: 0
  }), Ey = vt(Sy), xy = le({}, Bl, {
    newState: 0,
    oldState: 0,
    source: 0
  }), Ty = vt(xy), _y = [9, 13, 27, 32], Kc = yl && "CompositionEvent" in window, Qa = null;
  yl && "documentMode" in document && (Qa = document.documentMode);
  var zy = yl && "TextEvent" in window && !Qa, gf = yl && (!Kc || Qa && 8 < Qa && 11 >= Qa), yf = " ", bf = !1;
  function pf(e, t) {
    switch (e) {
      case "keyup":
        return _y.indexOf(t.keyCode) !== -1;
      case "keydown":
        return t.keyCode !== 229;
      case "keypress":
      case "mousedown":
      case "focusout":
        return !0;
      default:
        return !1;
    }
  }
  function Sf(e) {
    return e = e.detail, typeof e == "object" && "data" in e ? e.data : null;
  }
  var In = !1;
  function Cy(e, t) {
    switch (e) {
      case "compositionend":
        return Sf(t);
      case "keypress":
        return t.which !== 32 ? null : (bf = !0, yf);
      case "textInput":
        return e = t.data, e === yf && bf ? null : e;
      default:
        return null;
    }
  }
  function Ay(e, t) {
    if (In)
      return e === "compositionend" || !Kc && pf(e, t) ? (e = ff(), Ju = Gc = kl = null, In = !1, e) : null;
    switch (e) {
      case "paste":
        return null;
      case "keypress":
        if (!(t.ctrlKey || t.altKey || t.metaKey) || t.ctrlKey && t.altKey) {
          if (t.char && 1 < t.char.length)
            return t.char;
          if (t.which) return String.fromCharCode(t.which);
        }
        return null;
      case "compositionend":
        return gf && t.locale !== "ko" ? null : t.data;
      default:
        return null;
    }
  }
  var Ny = {
    color: !0,
    date: !0,
    datetime: !0,
    "datetime-local": !0,
    email: !0,
    month: !0,
    number: !0,
    password: !0,
    range: !0,
    search: !0,
    tel: !0,
    text: !0,
    time: !0,
    url: !0,
    week: !0
  };
  function Ef(e) {
    var t = e && e.nodeName && e.nodeName.toLowerCase();
    return t === "input" ? !!Ny[e.type] : t === "textarea";
  }
  function xf(e, t, l, n) {
    Kn ? Jn ? Jn.push(n) : Jn = [n] : Kn = n, t = Pi(t, "onChange"), 0 < t.length && (l = new Fu(
      "onChange",
      "change",
      null,
      l,
      n
    ), e.push({ event: l, listeners: t }));
  }
  var Za = null, Ka = null;
  function wy(e) {
    rh(e, 0);
  }
  function Pu(e) {
    var t = Ya(e);
    if (lf(t)) return e;
  }
  function Tf(e, t) {
    if (e === "change") return t;
  }
  var _f = !1;
  if (yl) {
    var Jc;
    if (yl) {
      var Ic = "oninput" in document;
      if (!Ic) {
        var zf = document.createElement("div");
        zf.setAttribute("oninput", "return;"), Ic = typeof zf.oninput == "function";
      }
      Jc = Ic;
    } else Jc = !1;
    _f = Jc && (!document.documentMode || 9 < document.documentMode);
  }
  function Cf() {
    Za && (Za.detachEvent("onpropertychange", Af), Ka = Za = null);
  }
  function Af(e) {
    if (e.propertyName === "value" && Pu(Ka)) {
      var t = [];
      xf(
        t,
        Ka,
        e,
        Lc(e)
      ), sf(wy, t);
    }
  }
  function Oy(e, t, l) {
    e === "focusin" ? (Cf(), Za = t, Ka = l, Za.attachEvent("onpropertychange", Af)) : e === "focusout" && Cf();
  }
  function Ry(e) {
    if (e === "selectionchange" || e === "keyup" || e === "keydown")
      return Pu(Ka);
  }
  function Uy(e, t) {
    if (e === "click") return Pu(t);
  }
  function My(e, t) {
    if (e === "input" || e === "change")
      return Pu(t);
  }
  function Dy(e, t) {
    return e === t && (e !== 0 || 1 / e === 1 / t) || e !== e && t !== t;
  }
  var wt = typeof Object.is == "function" ? Object.is : Dy;
  function Ja(e, t) {
    if (wt(e, t)) return !0;
    if (typeof e != "object" || e === null || typeof t != "object" || t === null)
      return !1;
    var l = Object.keys(e), n = Object.keys(t);
    if (l.length !== n.length) return !1;
    for (n = 0; n < l.length; n++) {
      var a = l[n];
      if (!Nc.call(t, a) || !wt(e[a], t[a]))
        return !1;
    }
    return !0;
  }
  function $c(e) {
    if (e = e || (typeof document < "u" ? document : void 0), typeof e > "u") return null;
    try {
      return e.activeElement || e.body;
    } catch {
      return e.body;
    }
  }
  function Nf(e) {
    for (; e && e.firstChild; ) e = e.firstChild;
    return e;
  }
  function wf(e, t) {
    var l = Nf(e);
    e = 0;
    for (var n; l; ) {
      if (l.nodeType === 3) {
        if (n = e + l.textContent.length, e <= t && n >= t)
          return { node: l, offset: t - e };
        e = n;
      }
      e: {
        for (; l; ) {
          if (l.nextSibling) {
            l = l.nextSibling;
            break e;
          }
          l = l.parentNode;
        }
        l = void 0;
      }
      l = Nf(l);
    }
  }
  function Of(e, t) {
    return e && t ? e === t ? !0 : e && e.nodeType === 3 ? !1 : t && t.nodeType === 3 ? Of(e, t.parentNode) : "contains" in e ? e.contains(t) : e.compareDocumentPosition ? !!(e.compareDocumentPosition(t) & 16) : !1 : !1;
  }
  function Rf(e) {
    e = e != null && e.ownerDocument != null && e.ownerDocument.defaultView != null ? e.ownerDocument.defaultView : window;
    for (var t = $c(e.document); t instanceof e.HTMLIFrameElement; ) {
      try {
        var l = typeof t.contentWindow.location.href == "string";
      } catch {
        l = !1;
      }
      if (l) e = t.contentWindow;
      else break;
      t = $c(e.document);
    }
    return t;
  }
  function Fc(e) {
    var t = e && e.nodeName && e.nodeName.toLowerCase();
    return t && (t === "input" && (e.type === "text" || e.type === "search" || e.type === "tel" || e.type === "url" || e.type === "password") || t === "textarea" || e.contentEditable === "true");
  }
  var jy = yl && "documentMode" in document && 11 >= document.documentMode, $n = null, Wc = null, Ia = null, Pc = !1;
  function Uf(e, t, l) {
    var n = l.window === l ? l.document : l.nodeType === 9 ? l : l.ownerDocument;
    Pc || $n == null || $n !== $c(n) || (n = $n, "selectionStart" in n && Fc(n) ? n = { start: n.selectionStart, end: n.selectionEnd } : (n = (n.ownerDocument && n.ownerDocument.defaultView || window).getSelection(), n = {
      anchorNode: n.anchorNode,
      anchorOffset: n.anchorOffset,
      focusNode: n.focusNode,
      focusOffset: n.focusOffset
    }), Ia && Ja(Ia, n) || (Ia = n, n = Pi(Wc, "onSelect"), 0 < n.length && (t = new Fu(
      "onSelect",
      "select",
      null,
      t,
      l
    ), e.push({ event: t, listeners: n }), t.target = $n)));
  }
  function vn(e, t) {
    var l = {};
    return l[e.toLowerCase()] = t.toLowerCase(), l["Webkit" + e] = "webkit" + t, l["Moz" + e] = "moz" + t, l;
  }
  var Fn = {
    animationend: vn("Animation", "AnimationEnd"),
    animationiteration: vn("Animation", "AnimationIteration"),
    animationstart: vn("Animation", "AnimationStart"),
    transitionrun: vn("Transition", "TransitionRun"),
    transitionstart: vn("Transition", "TransitionStart"),
    transitioncancel: vn("Transition", "TransitionCancel"),
    transitionend: vn("Transition", "TransitionEnd")
  }, eo = {}, Mf = {};
  yl && (Mf = document.createElement("div").style, "AnimationEvent" in window || (delete Fn.animationend.animation, delete Fn.animationiteration.animation, delete Fn.animationstart.animation), "TransitionEvent" in window || delete Fn.transitionend.transition);
  function gn(e) {
    if (eo[e]) return eo[e];
    if (!Fn[e]) return e;
    var t = Fn[e], l;
    for (l in t)
      if (t.hasOwnProperty(l) && l in Mf)
        return eo[e] = t[l];
    return e;
  }
  var Df = gn("animationend"), jf = gn("animationiteration"), Hf = gn("animationstart"), Hy = gn("transitionrun"), ky = gn("transitionstart"), By = gn("transitioncancel"), kf = gn("transitionend"), Bf = /* @__PURE__ */ new Map(), to = "abort auxClick beforeToggle cancel canPlay canPlayThrough click close contextMenu copy cut drag dragEnd dragEnter dragExit dragLeave dragOver dragStart drop durationChange emptied encrypted ended error fullscreenChange fullscreenError gotPointerCapture input invalid keyDown keyPress keyUp load loadedData loadedMetadata loadStart lostPointerCapture mouseDown mouseMove mouseOut mouseOver mouseUp paste pause play playing pointerCancel pointerDown pointerMove pointerOut pointerOver pointerUp progress rateChange reset resize seeked seeking stalled submit suspend timeUpdate touchCancel touchEnd touchStart volumeChange scroll toggle touchMove waiting wheel".split(
    " "
  );
  to.push("scrollEnd");
  function It(e, t) {
    Bf.set(e, t), hn(t, [e]);
  }
  var Ly = 0;
  function bl(e, t) {
    if (e.name != null && e.name !== "auto") return e.name;
    if (t.autoName !== null) return t.autoName;
    e = Pt.identifierPrefix;
    var l = Ly++;
    return e = "_" + e + "t_" + l.toString(32) + "_", t.autoName = e;
  }
  function Lf(e) {
    if (e == null || typeof e == "string")
      return e;
    var t = null, l = ya;
    if (l !== null)
      for (var n = 0; n < l.length; n++) {
        var a = e[l[n]];
        if (a != null) {
          if (a === "none") return "none";
          t = t == null ? a : t + (" " + a);
        }
      }
    return t ?? e.default;
  }
  function pl(e, t) {
    return e = Lf(e), t = Lf(t), t == null ? e === "auto" ? null : e : t === "auto" ? null : t;
  }
  var ei = typeof reportError == "function" ? reportError : function(e) {
    if (typeof window == "object" && typeof window.ErrorEvent == "function") {
      var t = new window.ErrorEvent("error", {
        bubbles: !0,
        cancelable: !0,
        message: typeof e == "object" && e !== null && typeof e.message == "string" ? String(e.message) : String(e),
        error: e
      });
      if (!window.dispatchEvent(t)) return;
    } else if (typeof process == "object" && typeof process.emit == "function") {
      process.emit("uncaughtException", e);
      return;
    }
    console.error(e);
  }, Lt = [], Wn = 0, lo = 0;
  function ti() {
    for (var e = Wn, t = lo = Wn = 0; t < e; ) {
      var l = Lt[t];
      Lt[t++] = null;
      var n = Lt[t];
      Lt[t++] = null;
      var a = Lt[t];
      Lt[t++] = null;
      var u = Lt[t];
      if (Lt[t++] = null, n !== null && a !== null) {
        var o = n.pending;
        o === null ? a.next = a : (a.next = o.next, o.next = a), n.pending = a;
      }
      u !== 0 && Yf(l, a, u);
    }
  }
  function li(e, t, l, n) {
    Lt[Wn++] = e, Lt[Wn++] = t, Lt[Wn++] = l, Lt[Wn++] = n, lo |= n, e.lanes |= n, e = e.alternate, e !== null && (e.lanes |= n);
  }
  function no(e, t, l, n) {
    return li(e, t, l, n), ni(e);
  }
  function yn(e, t) {
    return li(e, null, null, t), ni(e);
  }
  function Yf(e, t, l) {
    e.lanes |= l;
    var n = e.alternate;
    n !== null && (n.lanes |= l);
    for (var a = !1, u = e.return; u !== null; )
      u.childLanes |= l, n = u.alternate, n !== null && (n.childLanes |= l), u.tag === 22 && (e = u.stateNode, e === null || e._visibility & 1 || (a = !0)), e = u, u = u.return;
    return e.tag === 3 ? (u = e.stateNode, a && t !== null && (a = 31 - At(l), e = u.hiddenUpdates, n = e[a], n === null ? e[a] = [t] : n.push(t), t.lane = l | 536870912), u) : null;
  }
  function ni(e) {
    if (50 < yu)
      throw yu = 0, Zi = null, Error(r(185));
    for (var t = e.return; t !== null; )
      e = t, t = e.return;
    return e.tag === 3 ? e.stateNode : null;
  }
  var Pn = {};
  function Yy(e, t, l, n) {
    this.tag = e, this.key = l, this.sibling = this.child = this.return = this.stateNode = this.type = this.elementType = null, this.index = 0, this.refCleanup = this.ref = null, this.pendingProps = t, this.dependencies = this.memoizedState = this.updateQueue = this.memoizedProps = null, this.mode = n, this.subtreeFlags = this.flags = 0, this.deletions = null, this.childLanes = this.lanes = 0, this.alternate = null;
  }
  function St(e, t, l, n) {
    return new Yy(e, t, l, n);
  }
  function ao(e) {
    return e = e.prototype, !(!e || !e.isReactComponent);
  }
  function Sl(e, t) {
    var l = e.alternate;
    return l === null ? (l = St(
      e.tag,
      t,
      e.key,
      e.mode
    ), l.elementType = e.elementType, l.type = e.type, l.stateNode = e.stateNode, l.alternate = e, e.alternate = l) : (l.pendingProps = t, l.type = e.type, l.flags = 0, l.subtreeFlags = 0, l.deletions = null), l.flags = e.flags & 1206910976, l.childLanes = e.childLanes, l.lanes = e.lanes, l.child = e.child, l.memoizedProps = e.memoizedProps, l.memoizedState = e.memoizedState, l.updateQueue = e.updateQueue, t = e.dependencies, l.dependencies = t === null ? null : { lanes: t.lanes, firstContext: t.firstContext }, l.sibling = e.sibling, l.index = e.index, l.ref = e.ref, l.refCleanup = e.refCleanup, l;
  }
  function qf(e, t) {
    e.flags &= 1206910978;
    var l = e.alternate;
    return l === null ? (e.childLanes = 0, e.lanes = t, e.child = null, e.subtreeFlags = 0, e.memoizedProps = null, e.memoizedState = null, e.updateQueue = null, e.dependencies = null, e.stateNode = null) : (e.childLanes = l.childLanes, e.lanes = l.lanes, e.child = l.child, e.subtreeFlags = 0, e.deletions = null, e.memoizedProps = l.memoizedProps, e.memoizedState = l.memoizedState, e.updateQueue = l.updateQueue, e.type = l.type, t = l.dependencies, e.dependencies = t === null ? null : {
      lanes: t.lanes,
      firstContext: t.firstContext
    }), e;
  }
  function ai(e, t, l, n, a, u) {
    var o = 0;
    if (n = e, typeof n == "function") ao(n) && (o = 1);
    else if (typeof n == "string")
      o = hb(
        e,
        l,
        ll.current
      ) ? 26 : e === "html" || e === "head" || e === "body" ? 27 : 5;
    else
      e: switch (n) {
        case q:
          return e = St(31, l, t, a), e.elementType = q, e.lanes = u, e;
        case Ge:
          return bn(l.children, a, u, t);
        case Be:
          o = 8, a |= 24;
          break;
        case mt:
          return e = St(12, l, t, a | 2), e.elementType = mt, e.lanes = u, e;
        case ae:
          return e = St(13, l, t, a), e.elementType = ae, e.lanes = u, e;
        case ce:
          return e = St(19, l, t, a), e.elementType = ce, e.lanes = u, e;
        case G:
        case d:
          return e = a | 32, e = St(30, l, t, e), e.elementType = d, e.lanes = u, e.stateNode = {
            autoName: null,
            paired: null,
            clones: null,
            ref: null
          }, e;
        default:
          if (typeof n == "object" && n !== null)
            switch (n.$$typeof) {
              case Ae:
                o = 10;
                break e;
              case at:
                o = 9;
                break e;
              case X:
                o = 11;
                break e;
              case m:
                o = 14;
                break e;
              case g:
                o = 16, n = null;
                break e;
            }
          o = 29, l = Error(
            r(130, e === null ? "null" : typeof e, "")
          ), n = null;
      }
    return t = St(o, l, t, a), t.elementType = e, t.type = n, t.lanes = u, t;
  }
  function bn(e, t, l, n) {
    return e = St(7, e, n, t), e.lanes = l, e;
  }
  function uo(e, t, l) {
    return e = St(6, e, null, t), e.lanes = l, e;
  }
  function Gf(e) {
    var t = St(18, null, null, 0);
    return t.stateNode = e, t;
  }
  function io(e, t, l) {
    return t = St(
      4,
      e.children !== null ? e.children : [],
      e.key,
      t
    ), t.lanes = l, t.stateNode = {
      containerInfo: e.containerInfo,
      pendingChildren: null,
      implementation: e.implementation
    }, t;
  }
  var Vf = /* @__PURE__ */ new WeakMap();
  function Yt(e, t) {
    if (typeof e == "object" && e !== null) {
      var l = Vf.get(e);
      return l !== void 0 ? l : (t = {
        value: e,
        source: t,
        stack: Hs(t)
      }, Vf.set(e, t), t);
    }
    return {
      value: e,
      source: t,
      stack: Hs(t)
    };
  }
  var ea = [], ta = 0, ui = null, $a = 0, qt = [], Gt = 0, Ll = null, al = 1, ul = "";
  function El(e, t) {
    ea[ta++] = $a, ea[ta++] = ui, ui = e, $a = t;
  }
  function Xf(e, t, l) {
    qt[Gt++] = al, qt[Gt++] = ul, qt[Gt++] = Ll, Ll = e;
    var n = al;
    e = ul;
    var a = 32 - At(n) - 1;
    n &= ~(1 << a), l += 1;
    var u = 32 - At(t) + a;
    if (30 < u) {
      var o = a - a % 5;
      u = (n & (1 << o) - 1).toString(32), n >>= o, a -= o, al = 1 << 32 - At(t) + a | l << a | n, ul = u + e;
    } else
      al = 1 << u | l << a | n, ul = e;
  }
  function ii(e) {
    e.return !== null && (El(e, 1), Xf(e, 1, 0));
  }
  function co(e) {
    for (; e === ui; )
      ui = ea[--ta], ea[ta] = null, $a = ea[--ta], ea[ta] = null;
    for (; e === Ll; )
      Ll = qt[--Gt], qt[Gt] = null, ul = qt[--Gt], qt[Gt] = null, al = qt[--Gt], qt[Gt] = null;
  }
  function Qf(e, t) {
    qt[Gt++] = al, qt[Gt++] = ul, qt[Gt++] = Ll, al = t.id, ul = t.overflow, Ll = e;
  }
  var tt = null, He = null, he = !1, Yl = null, Vt = !1, oo = Error(r(519));
  function ql(e) {
    var t = Error(
      r(
        418,
        1 < arguments.length && arguments[1] !== void 0 && arguments[1] ? "text" : "HTML",
        ""
      )
    );
    throw Fa(Yt(t, e)), oo;
  }
  function Zf(e) {
    var t = e.stateNode, l = e.type, n = e.memoizedProps;
    switch (t[it] = e, t[pt] = n, l) {
      case "dialog":
        be("cancel", t), be("close", t);
        break;
      case "iframe":
      case "object":
      case "embed":
        be("load", t);
        break;
      case "video":
      case "audio":
        for (l = 0; l < pu.length; l++)
          be(pu[l], t);
        break;
      case "source":
        be("error", t);
        break;
      case "img":
      case "image":
      case "link":
        be("error", t), be("load", t);
        break;
      case "details":
        be("toggle", t);
        break;
      case "input":
        be("invalid", t), nf(
          t,
          n.value,
          n.defaultValue,
          n.checked,
          n.defaultChecked,
          n.type,
          n.name,
          !0
        );
        break;
      case "select":
        be("invalid", t);
        break;
      case "textarea":
        be("invalid", t), uf(t, n.value, n.defaultValue, n.children);
    }
    l = n.children, typeof l != "string" && typeof l != "number" && typeof l != "bigint" || t.textContent === "" + l || n.suppressHydrationWarning === !0 || mh(t.textContent, l) ? (n.popover != null && (be("beforetoggle", t), be("toggle", t)), n.onScroll != null && be("scroll", t), n.onScrollEnd != null && be("scrollend", t), n.onClick != null && (t.onclick = nl), t = !0) : t = !1, t || ql(e, !0);
  }
  function ci(e) {
    for (tt = e.return; tt; )
      switch (tt.tag) {
        case 5:
        case 31:
        case 13:
          Vt = !1;
          return;
        case 27:
        case 3:
          Vt = !0;
          return;
        default:
          tt = tt.return;
      }
  }
  function la(e) {
    if (e !== tt) return !1;
    if (!he) return ci(e), he = !0, !1;
    var t = e.tag, l;
    if ((l = t !== 3 && t !== 27) && ((l = t === 5) && (l = e.type, l = !(l !== "form" && l !== "button") || Lr(e.type, e.memoizedProps)), l = !l), l && He && ql(e), ci(e), t === 13) {
      if (e = e.memoizedState, e = e !== null ? e.dehydrated : null, !e) throw Error(r(317));
      He = Uh(e);
    } else if (t === 31) {
      if (e = e.memoizedState, e = e !== null ? e.dehydrated : null, !e) throw Error(r(317));
      He = Uh(e);
    } else
      t === 27 ? (t = He, nn(e.type) ? (e = Jr, Jr = null, He = e) : He = t) : He = tt ? Qt(e.stateNode.nextSibling) : null;
    return !0;
  }
  function pn() {
    He = tt = null, he = !1;
  }
  function ro() {
    var e = Yl;
    return e !== null && (Tt === null ? Tt = e : Tt.push.apply(
      Tt,
      e
    ), Yl = null), e;
  }
  function Fa(e) {
    Yl === null ? Yl = [e] : Yl.push(e);
  }
  var so = tl(null), Sn = null, xl = null;
  function Gl(e, t, l) {
    je(so, t._currentValue), t._currentValue = l;
  }
  function Tl(e) {
    e._currentValue = so.current, ut(so);
  }
  function oi(e, t, l) {
    for (; e !== null; ) {
      var n = e.alternate;
      if ((e.childLanes & t) !== t ? (e.childLanes |= t, n !== null && (n.childLanes |= t)) : n !== null && (n.childLanes & t) !== t && (n.childLanes |= t), e === l) break;
      e = e.return;
    }
  }
  function fo(e, t, l, n) {
    var a = e.child;
    for (a !== null && (a.return = e); a !== null; ) {
      var u = a.dependencies;
      if (u !== null) {
        var o = a.child;
        u = u.firstContext;
        e: for (; u !== null; ) {
          var s = u;
          u = a;
          for (var h = 0; h < t.length; h++)
            if (s.context === t[h]) {
              u.lanes |= l, s = u.alternate, s !== null && (s.lanes |= l), oi(
                u.return,
                l,
                e
              ), n || (o = null);
              break e;
            }
          u = s.next;
        }
      } else if (a.tag === 18) {
        if (o = a.return, o === null) throw Error(r(341));
        o.lanes |= l, u = o.alternate, u !== null && (u.lanes |= l), oi(o, l, e), o = null;
      } else
        a.tag === 13 && a.memoizedState !== null && a.memoizedState.dehydrated === null ? (a.lanes |= l, o = a.alternate, o !== null && (o.lanes |= l), oi(
          a.return,
          l,
          e
        ), o = a.child, o = o !== null ? o.sibling : null) : o = a.child;
      if (o !== null) o.return = a;
      else
        for (o = a; o !== null; ) {
          if (o === e) {
            o = null;
            break;
          }
          if (a = o.sibling, a !== null) {
            a.return = o.return, o = a;
            break;
          }
          o = o.return;
        }
      a = o;
    }
  }
  function En(e, t, l, n) {
    e = null;
    for (var a = t, u = !1; a !== null; ) {
      if (!u) {
        if ((a.flags & 524288) !== 0) u = !0;
        else if ((a.flags & 262144) !== 0) break;
      }
      if (a.tag === 10) {
        var o = a.alternate;
        if (o === null) throw Error(r(387));
        if (o = o.memoizedProps, o !== null) {
          var s = a.type;
          wt(a.pendingProps.value, o.value) || (e !== null ? e.push(s) : e = [s]);
        }
      } else if (a === ju.current) {
        if (o = a.alternate, o === null) throw Error(r(387));
        o.memoizedState.memoizedState !== a.memoizedState.memoizedState && (e !== null ? e.push(Aa) : e = [Aa]);
      }
      a = a.return;
    }
    return e !== null && fo(
      t,
      e,
      l,
      n
    ), t.flags |= 262144, e !== null;
  }
  function ri(e) {
    for (e = e.firstContext; e !== null; ) {
      if (!wt(
        e.context._currentValue,
        e.memoizedValue
      ))
        return !0;
      e = e.next;
    }
    return !1;
  }
  function xn(e) {
    Sn = e, xl = null, e = e.dependencies, e !== null && (e.firstContext = null);
  }
  function ct(e) {
    return Kf(Sn, e);
  }
  function si(e, t) {
    return Sn === null && xn(e), Kf(e, t);
  }
  function Kf(e, t) {
    var l = t._currentValue;
    if (t = { context: t, memoizedValue: l, next: null }, xl === null) {
      if (e === null) throw Error(r(308));
      xl = t, e.dependencies = { lanes: 0, firstContext: t }, e.flags |= 524288;
    } else xl = xl.next = t;
    return l;
  }
  var qy = typeof AbortController < "u" ? AbortController : function() {
    var e = [], t = this.signal = {
      aborted: !1,
      addEventListener: function(l, n) {
        e.push(n);
      }
    };
    this.abort = function() {
      t.aborted = !0, e.forEach(function(l) {
        return l();
      });
    };
  }, Gy = c.unstable_scheduleCallback, Vy = c.unstable_NormalPriority, Ke = {
    $$typeof: Ae,
    Consumer: null,
    Provider: null,
    _currentValue: null,
    _currentValue2: null,
    _threadCount: 0
  };
  function mo() {
    return {
      controller: new qy(),
      data: /* @__PURE__ */ new Map(),
      refCount: 0
    };
  }
  function Wa(e) {
    e.refCount--, e.refCount === 0 && Gy(Vy, function() {
      e.controller.abort();
    });
  }
  function Jf(e, t) {
    if ((e.pendingLanes & 4194048) !== 0) {
      var l = e.transitionTypes;
      for (l === null && (l = e.transitionTypes = []), e = 0; e < t.length; e++) {
        var n = t[e];
        l.indexOf(n) === -1 && l.push(n);
      }
    }
  }
  var Pa = null;
  function Xy(e) {
    var t = e.transitionTypes;
    return e.transitionTypes = null, t;
  }
  var eu = null, ho = 0, Tn = 0, na = null;
  function Qy(e, t) {
    if (eu === null) {
      var l = eu = [];
      ho = 0, Tn = Or(), na = {
        status: "pending",
        value: void 0,
        then: function(n) {
          l.push(n);
        }
      };
    }
    return ho++, t.then(If, If), t;
  }
  function If() {
    if (--ho === 0 && (Pa = null, eu !== null)) {
      na !== null && (na.status = "fulfilled");
      var e = eu;
      eu = null, Tn = 0, na = null;
      for (var t = 0; t < e.length; t++) (0, e[t])();
    }
  }
  function Zy(e, t) {
    var l = [], n = {
      status: "pending",
      value: null,
      reason: null,
      then: function(a) {
        l.push(a);
      }
    };
    return e.then(
      function() {
        n.status = "fulfilled", n.value = t;
        for (var a = 0; a < l.length; a++) (0, l[a])(t);
      },
      function(a) {
        for (n.status = "rejected", n.reason = a, a = 0; a < l.length; a++)
          (0, l[a])(void 0);
      }
    ), n;
  }
  var $f = J.S;
  J.S = function(e, t) {
    if (Gm = zt(), typeof t == "object" && t !== null && typeof t.then == "function" && Qy(e, t), Pa !== null)
      for (var l = Ea; l !== null; )
        Jf(l, Pa), l = l.next;
    if (l = e.types, l !== null) {
      for (var n = Ea; n !== null; )
        Jf(n, l), n = n.next;
      if (Tn !== 0) {
        n = Pa, n === null && (n = Pa = []);
        for (var a = 0; a < l.length; a++) {
          var u = l[a];
          n.indexOf(u) === -1 && n.push(u);
        }
      }
    }
    $f !== null && $f(e, t);
  };
  var _n = tl(null);
  function vo() {
    var e = _n.current;
    return e !== null ? e : Me.pooledCache;
  }
  function fi(e, t) {
    t === null ? je(_n, _n.current) : je(_n, t.pool);
  }
  function Ff() {
    var e = vo();
    return e === null ? null : { parent: Ke._currentValue, pool: e };
  }
  var aa = Error(r(460)), go = Error(r(474)), di = Error(r(542)), mi = { then: function() {
  } };
  function Wf(e) {
    return e = e.status, e === "fulfilled" || e === "rejected";
  }
  function Pf(e, t, l) {
    switch (l = e[l], l === void 0 ? e.push(t) : l !== t && (t.then(nl, nl), t = l), t.status) {
      case "fulfilled":
        return t.value;
      case "rejected":
        throw e = t.reason, td(e), e === void 0 && !("reason" in t) ? Error(r(600)) : e;
      default:
        if (typeof t.status == "string") t.then(nl, nl);
        else {
          if (e = Me, e !== null && 100 < e.shellSuspendCounter)
            throw Error(r(482));
          e = t, e.status = "pending", e.then(
            function(n) {
              if (t.status === "pending") {
                var a = t;
                a.status = "fulfilled", a.value = n;
              }
            },
            function(n) {
              if (t.status === "pending") {
                var a = t;
                a.status = "rejected", a.reason = n;
              }
            }
          );
        }
        switch (t.status) {
          case "fulfilled":
            return t.value;
          case "rejected":
            throw e = t.reason, td(e), e;
        }
        throw Cn = t, aa;
    }
  }
  function zn(e) {
    try {
      var t = e._init;
      return t(e._payload);
    } catch (l) {
      throw l !== null && typeof l == "object" && typeof l.then == "function" ? (Cn = l, aa) : l;
    }
  }
  var Cn = null;
  function ed() {
    if (Cn === null) throw Error(r(459));
    var e = Cn;
    return Cn = null, e;
  }
  function td(e) {
    if (e === aa || e === di)
      throw Error(r(483));
  }
  var ua = null, tu = 0;
  function hi(e) {
    var t = tu;
    return tu += 1, ua === null && (ua = []), Pf(ua, e, t);
  }
  function Vl(e, t) {
    t = t.props.ref, e.ref = t !== void 0 ? t : null;
  }
  function vi(e, t) {
    throw t.$$typeof === k ? Error(r(525)) : (e = Object.prototype.toString.call(t), Error(
      r(
        31,
        e === "[object Object]" ? "object with keys {" + Object.keys(t).join(", ") + "}" : e
      )
    ));
  }
  function ld(e) {
    function t(E, y) {
      if (e) {
        var z = E.deletions;
        z === null ? (E.deletions = [y], E.flags |= 16) : z.push(y);
      }
    }
    function l(E, y) {
      if (!e) return null;
      for (; y !== null; )
        t(E, y), y = y.sibling;
      return null;
    }
    function n(E) {
      for (var y = /* @__PURE__ */ new Map(); E !== null; )
        E.key === null ? y.set(E.index, E) : y.set(E.key, E), E = E.sibling;
      return y;
    }
    function a(E, y) {
      return E = Sl(E, y), E.index = 0, E.sibling = null, E;
    }
    function u(E, y, z) {
      return E.index = z, e ? (z = E.alternate, z !== null ? (z = z.index, z < y ? (E.flags |= 2, y) : z) : (E.flags |= 134217730, y)) : (E.flags |= 1048576, y);
    }
    function o(E) {
      return e && E.alternate === null && (E.flags |= 134217730), E;
    }
    function s(E, y, z, M) {
      return y === null || y.tag !== 6 ? (y = uo(z, E.mode, M), y.return = E, y) : (y = a(y, z), y.return = E, y);
    }
    function h(E, y, z, M) {
      var F = z.type;
      return F === Ge ? (E = N(
        E,
        y,
        z.props.children,
        M,
        z.key
      ), Vl(E, z), E) : y !== null && (y.elementType === F || typeof F == "object" && F !== null && F.$$typeof === g && zn(F) === y.type) ? (y = a(y, z.props), Vl(y, z), y.return = E, y) : (y = ai(
        z.type,
        z.key,
        z.props,
        null,
        E.mode,
        M
      ), Vl(y, z), y.return = E, y);
    }
    function x(E, y, z, M) {
      return y === null || y.tag !== 4 || y.stateNode.containerInfo !== z.containerInfo || y.stateNode.implementation !== z.implementation ? (y = io(z, E.mode, M), y.return = E, y) : (y = a(y, z.children || []), y.return = E, y);
    }
    function N(E, y, z, M, F) {
      return y === null || y.tag !== 7 ? (y = bn(
        z,
        E.mode,
        M,
        F
      ), y.return = E, y) : (y = a(y, z), y.return = E, y);
    }
    function D(E, y, z) {
      if (typeof y == "string" && y !== "" || typeof y == "number" || typeof y == "bigint")
        return y = uo(
          "" + y,
          E.mode,
          z
        ), y.return = E, y;
      if (typeof y == "object" && y !== null) {
        switch (y.$$typeof) {
          case Ue:
            return z = ai(
              y.type,
              y.key,
              y.props,
              null,
              E.mode,
              z
            ), Vl(z, y), z.return = E, z;
          case qe:
            return y = io(
              y,
              E.mode,
              z
            ), y.return = E, y;
          case g:
            return y = zn(y), D(E, y, z);
        }
        if (ie(y) || B(y))
          return y = bn(
            y,
            E.mode,
            z,
            null
          ), y.return = E, y;
        if (typeof y.then == "function")
          return D(E, hi(y), z);
        if (y.$$typeof === Ae)
          return D(
            E,
            si(E, y),
            z
          );
        vi(E, y);
      }
      return null;
    }
    function S(E, y, z, M) {
      var F = y !== null ? y.key : null;
      if (typeof z == "string" && z !== "" || typeof z == "number" || typeof z == "bigint")
        return F !== null ? null : s(E, y, "" + z, M);
      if (typeof z == "object" && z !== null) {
        switch (z.$$typeof) {
          case Ue:
            return z.key === F ? h(E, y, z, M) : null;
          case qe:
            return z.key === F ? x(E, y, z, M) : null;
          case g:
            return z = zn(z), S(E, y, z, M);
        }
        if (ie(z) || B(z))
          return F !== null ? null : N(E, y, z, M, null);
        if (typeof z.then == "function")
          return S(
            E,
            y,
            hi(z),
            M
          );
        if (z.$$typeof === Ae)
          return S(
            E,
            y,
            si(E, z),
            M
          );
        vi(E, z);
      }
      return null;
    }
    function A(E, y, z, M, F) {
      if (typeof M == "string" && M !== "" || typeof M == "number" || typeof M == "bigint")
        return E = E.get(z) || null, s(y, E, "" + M, F);
      if (typeof M == "object" && M !== null) {
        switch (M.$$typeof) {
          case Ue:
            return E = E.get(
              M.key === null ? z : M.key
            ) || null, h(y, E, M, F);
          case qe:
            return E = E.get(
              M.key === null ? z : M.key
            ) || null, x(y, E, M, F);
          case g:
            return M = zn(M), A(
              E,
              y,
              z,
              M,
              F
            );
        }
        if (ie(M) || B(M))
          return E = E.get(z) || null, N(y, E, M, F, null);
        if (typeof M.then == "function")
          return A(
            E,
            y,
            z,
            hi(M),
            F
          );
        if (M.$$typeof === Ae)
          return A(
            E,
            y,
            z,
            si(y, M),
            F
          );
        vi(y, M);
      }
      return null;
    }
    function Z(E, y, z, M) {
      for (var F = null, Se = null, ue = y, oe = y = 0, $e = null; ue !== null && oe < z.length; oe++) {
        ue.index > oe ? ($e = ue, ue = null) : $e = ue.sibling;
        var xe = S(
          E,
          ue,
          z[oe],
          M
        );
        if (xe === null) {
          ue === null && (ue = $e);
          break;
        }
        e && ue && xe.alternate === null && t(E, ue), y = u(xe, y, oe), Se === null ? F = xe : Se.sibling = xe, Se = xe, ue = $e;
      }
      if (oe === z.length)
        return l(E, ue), he && El(E, oe), F;
      if (ue === null) {
        for (; oe < z.length; oe++)
          ue = D(E, z[oe], M), ue !== null && (y = u(
            ue,
            y,
            oe
          ), Se === null ? F = ue : Se.sibling = ue, Se = ue);
        return he && El(E, oe), F;
      }
      for (ue = n(ue); oe < z.length; oe++)
        $e = A(
          ue,
          E,
          oe,
          z[oe],
          M
        ), $e !== null && (e && (xe = $e.alternate, xe !== null && ue.delete(xe.key === null ? oe : xe.key)), y = u(
          $e,
          y,
          oe
        ), Se === null ? F = $e : Se.sibling = $e, Se = $e);
      return e && ue.forEach(function(rn) {
        return t(E, rn);
      }), he && El(E, oe), F;
    }
    function te(E, y, z, M) {
      if (z == null) throw Error(r(151));
      for (var F = null, Se = null, ue = y, oe = y = 0, $e = null, xe = z.next(); ue !== null && !xe.done; oe++, xe = z.next()) {
        ue.index > oe ? ($e = ue, ue = null) : $e = ue.sibling;
        var rn = S(E, ue, xe.value, M);
        if (rn === null) {
          ue === null && (ue = $e);
          break;
        }
        e && ue && rn.alternate === null && t(E, ue), y = u(rn, y, oe), Se === null ? F = rn : Se.sibling = rn, Se = rn, ue = $e;
      }
      if (xe.done)
        return l(E, ue), he && El(E, oe), F;
      if (ue === null) {
        for (; !xe.done; oe++, xe = z.next())
          xe = D(E, xe.value, M), xe !== null && (y = u(xe, y, oe), Se === null ? F = xe : Se.sibling = xe, Se = xe);
        return he && El(E, oe), F;
      }
      for (ue = n(ue); !xe.done; oe++, xe = z.next())
        xe = A(ue, E, oe, xe.value, M), xe !== null && (e && ($e = xe.alternate, $e !== null && ue.delete(
          $e.key === null ? oe : $e.key
        )), y = u(xe, y, oe), Se === null ? F = xe : Se.sibling = xe, Se = xe);
      return e && ue.forEach(function(Cb) {
        return t(E, Cb);
      }), he && El(E, oe), F;
    }
    function me(E, y, z, M) {
      if (typeof z == "object" && z !== null && z.type === Ge && z.key === null && z.props.ref === void 0 && (z = z.props.children), typeof z == "object" && z !== null) {
        switch (z.$$typeof) {
          case Ue:
            e: {
              for (var F = z.key; y !== null; ) {
                if (y.key === F) {
                  if (F = z.type, F === Ge) {
                    if (y.tag === 7) {
                      l(
                        E,
                        y.sibling
                      ), M = a(
                        y,
                        z.props.children
                      ), Vl(M, z), M.return = E, E = M;
                      break e;
                    }
                  } else if (y.elementType === F || typeof F == "object" && F !== null && F.$$typeof === g && zn(F) === y.type) {
                    l(
                      E,
                      y.sibling
                    ), M = a(y, z.props), Vl(M, z), M.return = E, E = M;
                    break e;
                  }
                  l(E, y);
                  break;
                } else t(E, y);
                y = y.sibling;
              }
              z.type === Ge ? (M = bn(
                z.props.children,
                E.mode,
                M,
                z.key
              ), Vl(M, z), M.return = E, E = M) : (M = ai(
                z.type,
                z.key,
                z.props,
                null,
                E.mode,
                M
              ), Vl(M, z), M.return = E, E = M);
            }
            return o(E);
          case qe:
            e: {
              for (F = z.key; y !== null; ) {
                if (y.key === F)
                  if (y.tag === 4 && y.stateNode.containerInfo === z.containerInfo && y.stateNode.implementation === z.implementation) {
                    l(
                      E,
                      y.sibling
                    ), M = a(y, z.children || []), M.return = E, E = M;
                    break e;
                  } else {
                    l(E, y);
                    break;
                  }
                else t(E, y);
                y = y.sibling;
              }
              M = io(z, E.mode, M), M.return = E, E = M;
            }
            return o(E);
          case g:
            return z = zn(z), me(
              E,
              y,
              z,
              M
            );
        }
        if (ie(z))
          return Z(
            E,
            y,
            z,
            M
          );
        if (B(z)) {
          if (F = B(z), typeof F != "function") throw Error(r(150));
          return z = F.call(z), te(
            E,
            y,
            z,
            M
          );
        }
        if (typeof z.then == "function")
          return me(
            E,
            y,
            hi(z),
            M
          );
        if (z.$$typeof === Ae)
          return me(
            E,
            y,
            si(E, z),
            M
          );
        vi(E, z);
      }
      return typeof z == "string" && z !== "" || typeof z == "number" || typeof z == "bigint" ? (z = "" + z, y !== null && y.tag === 6 ? (l(E, y.sibling), M = a(y, z), M.return = E, E = M) : (l(E, y), M = uo(z, E.mode, M), M.return = E, E = M), o(E)) : l(E, y);
    }
    return function(E, y, z, M) {
      try {
        tu = 0;
        var F = me(
          E,
          y,
          z,
          M
        );
        return ua = null, F;
      } catch (ue) {
        if (ue === aa || ue === di) throw ue;
        var Se = St(29, ue, null, E.mode);
        return Se.lanes = M, Se.return = E, Se;
      }
    };
  }
  var An = ld(!0), nd = ld(!1), Xl = !1;
  function yo(e) {
    e.updateQueue = {
      baseState: e.memoizedState,
      firstBaseUpdate: null,
      lastBaseUpdate: null,
      shared: { pending: null, lanes: 0, hiddenCallbacks: null },
      callbacks: null
    };
  }
  function bo(e, t) {
    e = e.updateQueue, t.updateQueue === e && (t.updateQueue = {
      baseState: e.baseState,
      firstBaseUpdate: e.firstBaseUpdate,
      lastBaseUpdate: e.lastBaseUpdate,
      shared: e.shared,
      callbacks: null
    });
  }
  function Ql(e) {
    return { lane: e, tag: 0, payload: null, callback: null, next: null };
  }
  function Zl(e, t, l) {
    var n = e.updateQueue;
    if (n === null) return null;
    if (n = n.shared, (_e & 2) !== 0) {
      var a = n.pending;
      return a === null ? t.next = t : (t.next = a.next, a.next = t), n.pending = t, t = ni(e), Yf(e, null, l), t;
    }
    return li(e, n, t, l), ni(e);
  }
  function lu(e, t, l) {
    if (t = t.updateQueue, t !== null && (t = t.shared, (l & 4194048) !== 0)) {
      var n = t.lanes;
      n &= e.pendingLanes, l |= n, t.lanes = l, Vs(e, l);
    }
  }
  function po(e, t) {
    var l = e.updateQueue, n = e.alternate;
    if (n !== null && (n = n.updateQueue, l === n)) {
      var a = null, u = null;
      if (l = l.firstBaseUpdate, l !== null) {
        do {
          var o = {
            lane: l.lane,
            tag: l.tag,
            payload: l.payload,
            callback: null,
            next: null
          };
          u === null ? a = u = o : u = u.next = o, l = l.next;
        } while (l !== null);
        u === null ? a = u = t : u = u.next = t;
      } else a = u = t;
      l = {
        baseState: n.baseState,
        firstBaseUpdate: a,
        lastBaseUpdate: u,
        shared: n.shared,
        callbacks: n.callbacks
      }, e.updateQueue = l;
      return;
    }
    e = l.lastBaseUpdate, e === null ? l.firstBaseUpdate = t : e.next = t, l.lastBaseUpdate = t;
  }
  var So = !1;
  function nu() {
    if (So) {
      var e = na;
      if (e !== null) throw e;
    }
  }
  function au(e, t, l, n) {
    So = !1;
    var a = e.updateQueue;
    Xl = !1;
    var u = a.firstBaseUpdate, o = a.lastBaseUpdate, s = a.shared.pending;
    if (s !== null) {
      a.shared.pending = null;
      var h = s, x = h.next;
      h.next = null, o === null ? u = x : o.next = x, o = h;
      var N = e.alternate;
      N !== null && (N = N.updateQueue, s = N.lastBaseUpdate, s !== o && (s === null ? N.firstBaseUpdate = x : s.next = x, N.lastBaseUpdate = h));
    }
    if (u !== null) {
      var D = a.baseState;
      o = 0, N = x = h = null, s = u;
      do {
        var S = s.lane & -536870913, A = S !== s.lane;
        if (A ? (pe & S) === S : (n & S) === S) {
          S !== 0 && S === Tn && (So = !0), N !== null && (N = N.next = {
            lane: 0,
            tag: s.tag,
            payload: s.payload,
            callback: null,
            next: null
          });
          e: {
            var Z = e, te = s;
            S = t;
            var me = l;
            switch (te.tag) {
              case 1:
                if (Z = te.payload, typeof Z == "function") {
                  D = Z.call(me, D, S);
                  break e;
                }
                D = Z;
                break e;
              case 3:
                Z.flags = Z.flags & -65537 | 128;
              case 0:
                if (Z = te.payload, S = typeof Z == "function" ? Z.call(me, D, S) : Z, S == null) break e;
                D = le({}, D, S);
                break e;
              case 2:
                Xl = !0;
            }
          }
          S = s.callback, S !== null && (e.flags |= 64, A && (e.flags |= 8192), A = a.callbacks, A === null ? a.callbacks = [S] : A.push(S));
        } else
          A = {
            lane: S,
            tag: s.tag,
            payload: s.payload,
            callback: s.callback,
            next: null
          }, N === null ? (x = N = A, h = D) : N = N.next = A, o |= S;
        if (s = s.next, s === null) {
          if (s = a.shared.pending, s === null)
            break;
          A = s, s = A.next, A.next = null, a.lastBaseUpdate = A, a.shared.pending = null;
        }
      } while (!0);
      N === null && (h = D), a.baseState = h, a.firstBaseUpdate = x, a.lastBaseUpdate = N, u === null && (a.shared.lanes = 0), Pl |= o, e.lanes = o, e.memoizedState = D;
    }
  }
  function ad(e, t) {
    if (typeof e != "function")
      throw Error(r(191, e));
    e.call(t);
  }
  function ud(e, t) {
    var l = e.callbacks;
    if (l !== null)
      for (e.callbacks = null, e = 0; e < l.length; e++)
        ad(l[e], t);
  }
  var Kl = tl(null), gi = tl(0);
  function id(e, t) {
    e = Nl, je(gi, e), je(Kl, t), Nl = e | t.baseLanes;
  }
  function Eo() {
    je(gi, Nl), je(Kl, Kl.current);
  }
  function xo() {
    Nl = gi.current, ut(Kl), ut(gi);
  }
  var ot = tl(null), ht = null;
  function Jl(e) {
    var t = e.alternate;
    je(rt, rt.current & 1), je(ot, e), ht === null && (t === null || Kl.current !== null || t.memoizedState !== null) && (ht = e);
  }
  function To(e) {
    je(rt, rt.current), je(ot, e), ht === null && (ht = e);
  }
  function cd(e) {
    e.tag === 22 ? (je(rt, rt.current), je(ot, e), ht === null && (ht = e)) : Il();
  }
  function Il() {
    je(rt, rt.current), je(ot, ot.current);
  }
  function Ot(e) {
    ut(ot), ht === e && (ht = null), ut(rt);
  }
  var rt = tl(0);
  function uu(e, t) {
    je(ot, ot.current), je(rt, t);
  }
  function _o(e) {
    ut(rt), ut(ot), ht === e && (ht = null);
  }
  function yi(e) {
    for (var t = e; t !== null; ) {
      if (t.tag === 13) {
        var l = t.memoizedState;
        if (l !== null && (l = l.dehydrated, l === null || Zr(l) || Kr(l)))
          return t;
      } else if (t.tag === 19 && t.memoizedProps.revealOrder !== "independent") {
        if ((t.flags & 128) !== 0) return t;
      } else if (t.child !== null) {
        t.child.return = t, t = t.child;
        continue;
      }
      if (t === e) break;
      for (; t.sibling === null; ) {
        if (t.return === null || t.return === e) return null;
        t = t.return;
      }
      t.sibling.return = t.return, t = t.sibling;
    }
    return null;
  }
  var _l = 0, de = null, Re = null, Je = null, bi = !1, ia = !1, Nn = !1, pi = 0, iu = 0, ca = null, Ky = 0;
  function Xe() {
    throw Error(r(321));
  }
  function zo(e, t) {
    if (t === null) return !1;
    for (var l = 0; l < t.length && l < e.length; l++)
      if (!wt(e[l], t[l])) return !1;
    return !0;
  }
  function Co(e, t, l, n, a, u) {
    return _l = u, de = t, t.memoizedState = null, t.updateQueue = null, t.lanes = 0, J.H = e === null || e.memoizedState === null ? Xd : Qd, Nn = !1, u = l(n, a), Nn = !1, ia && (u = rd(
      t,
      l,
      n,
      a
    )), od(e), u;
  }
  function od(e) {
    J.H = Ci;
    var t = Re !== null && Re.next !== null;
    if (_l = 0, Je = Re = de = null, bi = !1, iu = 0, ca = null, t) throw Error(r(300));
    e === null || Ie || (e = e.dependencies, e !== null && ri(e) && (Ie = !0));
  }
  function rd(e, t, l, n) {
    de = e;
    var a = 0;
    do {
      if (ia && (ca = null), iu = 0, ia = !1, 25 <= a) throw Error(r(301));
      if (a += 1, Je = Re = null, e.updateQueue != null) {
        var u = e.updateQueue;
        u.lastEffect = null, u.events = null, u.stores = null, u.memoCache != null && (u.memoCache.index = 0);
      }
      J.H = t0, u = t(l, n);
    } while (ia);
    return u;
  }
  function Jy() {
    var e = J.H, t = e.useState()[0];
    return t = typeof t.then == "function" ? cu(t) : t, e = e.useState()[0], (Re !== null ? Re.memoizedState : null) !== e && (de.flags |= 1024), t;
  }
  function Ao() {
    var e = pi !== 0;
    return pi = 0, e;
  }
  function No(e, t, l) {
    t.updateQueue = e.updateQueue, t.flags &= -2053, e.lanes &= ~l;
  }
  function wo(e) {
    if (bi) {
      for (e = e.memoizedState; e !== null; ) {
        var t = e.queue;
        t !== null && (t.pending = null), e = e.next;
      }
      bi = !1;
    }
    _l = 0, Je = Re = de = null, ia = !1, iu = pi = 0, ca = null;
  }
  function gt() {
    var e = {
      memoizedState: null,
      baseState: null,
      baseQueue: null,
      queue: null,
      next: null
    };
    return Je === null ? de.memoizedState = Je = e : Je = Je.next = e, Je;
  }
  function Ze() {
    if (Re === null) {
      var e = de.alternate;
      e = e !== null ? e.memoizedState : null;
    } else e = Re.next;
    var t = Je === null ? de.memoizedState : Je.next;
    if (t !== null)
      Je = t, Re = e;
    else {
      if (e === null)
        throw de.alternate === null ? Error(r(467)) : Error(r(310));
      Re = e, e = {
        memoizedState: Re.memoizedState,
        baseState: Re.baseState,
        baseQueue: Re.baseQueue,
        queue: Re.queue,
        next: null
      }, Je === null ? de.memoizedState = Je = e : Je = Je.next = e;
    }
    return Je;
  }
  function Si() {
    return { lastEffect: null, events: null, stores: null, memoCache: null };
  }
  function cu(e) {
    var t = iu;
    return iu += 1, ca === null && (ca = []), e = Pf(ca, e, t), t = de, (Je === null ? t.memoizedState : Je.next) === null && (t = t.alternate, J.H = t === null || t.memoizedState === null ? Xd : Qd), e;
  }
  function Ei(e) {
    if (e !== null && typeof e == "object") {
      if (typeof e.then == "function") return cu(e);
      if (e.$$typeof === v) return;
      if (e.$$typeof === Ae) return ct(e);
    }
    throw Error(r(438, String(e)));
  }
  function Oo(e) {
    var t = null, l = de.updateQueue;
    if (l !== null && (t = l.memoCache), t == null) {
      var n = de.alternate;
      n !== null && (n = n.updateQueue, n !== null && (n = n.memoCache, n != null && (t = {
        data: n.data.map(function(a) {
          return a.slice();
        }),
        index: 0
      })));
    }
    if (t == null && (t = { data: [], index: 0 }), l === null && (l = Si(), de.updateQueue = l), l.memoCache = t, l = t.data[t.index], l === void 0)
      for (l = t.data[t.index] = Array(e), n = 0; n < e; n++)
        l[n] = Y;
    return t.index++, l;
  }
  function zl(e, t) {
    return typeof t == "function" ? t(e) : t;
  }
  function xi(e) {
    var t = Ze();
    return Ro(t, Re, e);
  }
  function Ro(e, t, l) {
    var n = e.queue;
    if (n === null) throw Error(r(311));
    n.lastRenderedReducer = l;
    var a = e.baseQueue, u = n.pending;
    if (u !== null) {
      if (a !== null) {
        var o = a.next;
        a.next = u.next, u.next = o;
      }
      t.baseQueue = a = u, n.pending = null;
    }
    if (u = e.baseState, a === null) e.memoizedState = u;
    else {
      t = a.next;
      var s = o = null, h = null, x = t, N = !1;
      do {
        var D = x.lane & -536870913;
        if (D !== x.lane ? (pe & D) === D : (_l & D) === D) {
          var S = x.revertLane;
          if (S === 0)
            h !== null && (h = h.next = {
              lane: 0,
              revertLane: 0,
              gesture: null,
              action: x.action,
              hasEagerState: x.hasEagerState,
              eagerState: x.eagerState,
              next: null
            }), D === Tn && (N = !0);
          else if ((_l & S) === S) {
            x = x.next, S === Tn && (N = !0);
            continue;
          } else
            D = {
              lane: 0,
              revertLane: x.revertLane,
              gesture: null,
              action: x.action,
              hasEagerState: x.hasEagerState,
              eagerState: x.eagerState,
              next: null
            }, h === null ? (s = h = D, o = u) : h = h.next = D, de.lanes |= S, Pl |= S;
          D = x.action, Nn && l(u, D), u = x.hasEagerState ? x.eagerState : l(u, D);
        } else
          S = {
            lane: D,
            revertLane: x.revertLane,
            gesture: x.gesture,
            action: x.action,
            hasEagerState: x.hasEagerState,
            eagerState: x.eagerState,
            next: null
          }, h === null ? (s = h = S, o = u) : h = h.next = S, de.lanes |= D, Pl |= D;
        x = x.next;
      } while (x !== null && x !== t);
      if (h === null ? o = u : h.next = s, !wt(u, e.memoizedState) && (Ie = !0, N && (l = na, l !== null)))
        throw l;
      e.memoizedState = u, e.baseState = o, e.baseQueue = h, n.lastRenderedState = u;
    }
    return a === null && (n.lanes = 0), [e.memoizedState, n.dispatch];
  }
  function Uo(e) {
    var t = Ze(), l = t.queue;
    if (l === null) throw Error(r(311));
    l.lastRenderedReducer = e;
    var n = l.dispatch, a = l.pending, u = t.memoizedState;
    if (a !== null) {
      l.pending = null;
      var o = a = a.next;
      do
        u = e(u, o.action), o = o.next;
      while (o !== a);
      wt(u, t.memoizedState) || (Ie = !0), t.memoizedState = u, t.baseQueue === null && (t.baseState = u), l.lastRenderedState = u;
    }
    return [u, n];
  }
  function sd(e, t, l) {
    var n = de, a = Ze(), u = he;
    if (u) {
      if (l === void 0) throw Error(r(407));
      l = l();
    } else l = t();
    var o = !wt(
      (Re || a).memoizedState,
      l
    );
    if (o && (a.memoizedState = l, Ie = !0), a = a.queue, jo(md.bind(null, n, a, e), [
      e
    ]), e = a.getSnapshot !== t || o || Je !== null && (Je.memoizedState.tag & 1) !== 0, oa(
      e ? 9 : 8,
      { destroy: void 0 },
      dd.bind(null, n, a, l, t),
      null
    ), e) {
      if (n.flags |= 2048, Me === null) throw Error(r(349));
      u || (_l & 127) !== 0 || fd(n, t, l);
    }
    return l;
  }
  function fd(e, t, l) {
    e.flags |= 16384, e = { getSnapshot: t, value: l }, t = de.updateQueue, t === null ? (t = Si(), de.updateQueue = t, t.stores = [e]) : (l = t.stores, l === null ? t.stores = [e] : l.push(e));
  }
  function dd(e, t, l, n) {
    t.value = l, t.getSnapshot = n, hd(t) && vd(e);
  }
  function md(e, t, l) {
    return l(function() {
      hd(t) && vd(e);
    });
  }
  function hd(e) {
    var t = e.getSnapshot;
    e = e.value;
    try {
      var l = t();
      return !wt(e, l);
    } catch {
      return !0;
    }
  }
  function vd(e) {
    var t = yn(e, 2);
    t !== null && _t(t, e, 2);
  }
  function Mo(e) {
    var t = gt();
    if (typeof e == "function") {
      var l = e;
      if (e = l(), Nn) {
        Hl(!0);
        try {
          l();
        } finally {
          Hl(!1);
        }
      }
    }
    return t.memoizedState = t.baseState = e, t.queue = {
      pending: null,
      lanes: 0,
      dispatch: null,
      lastRenderedReducer: zl,
      lastRenderedState: e
    }, t;
  }
  function gd(e, t, l, n) {
    return e.baseState = l, Ro(
      e,
      Re,
      typeof n == "function" ? n : zl
    );
  }
  function Iy(e, t, l, n, a) {
    if (zi(e)) throw Error(r(485));
    if (e = t.action, e !== null) {
      var u = {
        payload: a,
        action: e,
        next: null,
        isTransition: !0,
        status: "pending",
        value: null,
        reason: null,
        listeners: [],
        then: function(o) {
          u.listeners.push(o);
        }
      };
      J.T !== null ? l(!0) : u.isTransition = !1, n(u), l = t.pending, l === null ? (u.next = t.pending = u, yd(t, u)) : (u.next = l.next, t.pending = l.next = u);
    }
  }
  function yd(e, t) {
    var l = t.action, n = t.payload, a = e.state;
    if (t.isTransition) {
      var u = J.T, o = {};
      o.types = u !== null ? u.types : null, J.T = o;
      try {
        var s = l(a, n), h = J.S;
        h !== null && h(o, s), bd(e, t, s);
      } catch (x) {
        Do(e, t, x);
      } finally {
        u !== null && o.types !== null && (u.types = o.types), J.T = u;
      }
    } else
      try {
        u = l(a, n), bd(e, t, u);
      } catch (x) {
        Do(e, t, x);
      }
  }
  function bd(e, t, l) {
    l !== null && typeof l == "object" && typeof l.then == "function" ? l.then(
      function(n) {
        pd(e, t, n);
      },
      function(n) {
        return Do(e, t, n);
      }
    ) : pd(e, t, l);
  }
  function pd(e, t, l) {
    t.status = "fulfilled", t.value = l, Sd(t), e.state = l, t = e.pending, t !== null && (l = t.next, l === t ? e.pending = null : (l = l.next, t.next = l, yd(e, l)));
  }
  function Do(e, t, l) {
    var n = e.pending;
    if (e.pending = null, n !== null) {
      n = n.next;
      do
        t.status = "rejected", t.reason = l, Sd(t), t = t.next;
      while (t !== n);
    }
    e.action = null;
  }
  function Sd(e) {
    e = e.listeners;
    for (var t = 0; t < e.length; t++) (0, e[t])();
  }
  function Ed(e, t) {
    return t;
  }
  function xd(e, t) {
    if (he) {
      var l = Me.formState;
      if (l !== null) {
        e: {
          var n = de;
          if (he) {
            if (He) {
              t: {
                for (var a = He, u = Vt; a.nodeType !== 8; ) {
                  if (!u) {
                    a = null;
                    break t;
                  }
                  if (a = Qt(
                    a.nextSibling
                  ), a === null) {
                    a = null;
                    break t;
                  }
                }
                u = a.data, a = u === "F!" || u === "F" ? a : null;
              }
              if (a) {
                He = Qt(
                  a.nextSibling
                ), n = a.data === "F!";
                break e;
              }
            }
            ql(n);
          }
          n = !1;
        }
        n && (t = l[0]);
      }
    }
    return l = gt(), l.memoizedState = l.baseState = t, n = {
      pending: null,
      lanes: 0,
      dispatch: null,
      lastRenderedReducer: Ed,
      lastRenderedState: t
    }, l.queue = n, l = qd.bind(
      null,
      de,
      n
    ), n.dispatch = l, n = Mo(!1), u = Yo.bind(
      null,
      de,
      !1,
      n.queue
    ), n = gt(), a = {
      state: t,
      dispatch: null,
      action: e,
      pending: null
    }, n.queue = a, l = Iy.bind(
      null,
      de,
      a,
      u,
      l
    ), a.dispatch = l, n.memoizedState = e, [t, l, !1];
  }
  function Td(e) {
    var t = Ze();
    return _d(t, Re, e);
  }
  function _d(e, t, l) {
    if (t = Ro(
      e,
      t,
      Ed
    )[0], e = xi(zl)[0], typeof t == "object" && t !== null && typeof t.then == "function")
      try {
        var n = cu(t);
      } catch (o) {
        throw o === aa ? di : o;
      }
    else n = t;
    t = Ze();
    var a = t.queue, u = a.dispatch;
    return l !== t.memoizedState && (de.flags |= 2048, oa(
      9,
      { destroy: void 0 },
      $y.bind(null, a, l),
      null
    )), [n, u, e];
  }
  function $y(e, t) {
    e.action = t;
  }
  function zd(e) {
    var t = Ze(), l = Re;
    if (l !== null)
      return _d(t, l, e);
    Ze(), t = t.memoizedState, l = Ze();
    var n = l.queue.dispatch;
    return l.memoizedState = e, [t, n, !1];
  }
  function oa(e, t, l, n) {
    return e = { tag: e, create: l, deps: n, inst: t, next: null }, t = de.updateQueue, t === null && (t = Si(), de.updateQueue = t), l = t.lastEffect, l === null ? t.lastEffect = e.next = e : (n = l.next, l.next = e, e.next = n, t.lastEffect = e), e;
  }
  function Cd() {
    return Ze().memoizedState;
  }
  function Ti(e, t, l, n) {
    var a = gt();
    de.flags |= e, a.memoizedState = oa(
      1 | t,
      { destroy: void 0 },
      l,
      n === void 0 ? null : n
    );
  }
  function _i(e, t, l, n) {
    var a = Ze();
    n = n === void 0 ? null : n;
    var u = a.memoizedState.inst;
    Re !== null && n !== null && zo(n, Re.memoizedState.deps) ? a.memoizedState = oa(t, u, l, n) : (de.flags |= e, a.memoizedState = oa(
      1 | t,
      u,
      l,
      n
    ));
  }
  function Ad(e, t) {
    Ti(8390656, 8, e, t);
  }
  function jo(e, t) {
    _i(2048, 8, e, t);
  }
  function Fy(e) {
    de.flags |= 4;
    var t = de.updateQueue;
    if (t === null)
      t = Si(), de.updateQueue = t, t.events = [e];
    else {
      var l = t.events;
      l === null ? t.events = [e] : l.push(e);
    }
  }
  function Nd(e) {
    var t = Ze().memoizedState;
    return Fy({ ref: t, nextImpl: e }), function() {
      if ((_e & 2) !== 0) throw Error(r(440));
      return t.impl.apply(void 0, arguments);
    };
  }
  function wd(e, t) {
    return _i(4, 2, e, t);
  }
  function Od(e, t) {
    return _i(4, 4, e, t);
  }
  function Rd(e, t) {
    if (typeof t == "function") {
      e = e();
      var l = t(e);
      return function() {
        typeof l == "function" ? l() : t(null);
      };
    }
    if (t != null)
      return e = e(), t.current = e, function() {
        t.current = null;
      };
  }
  function Ud(e, t, l) {
    l = l != null ? l.concat([e]) : null, _i(4, 4, Rd.bind(null, t, e), l);
  }
  function Ho() {
  }
  function Md(e, t) {
    var l = Ze();
    t = t === void 0 ? null : t;
    var n = l.memoizedState;
    return t !== null && zo(t, n[1]) ? n[0] : (l.memoizedState = [e, t], e);
  }
  function Dd(e, t) {
    var l = Ze();
    t = t === void 0 ? null : t;
    var n = l.memoizedState;
    if (t !== null && zo(t, n[1]))
      return n[0];
    if (n = e(), Nn) {
      Hl(!0);
      try {
        e();
      } finally {
        Hl(!1);
      }
    }
    return l.memoizedState = [n, t], n;
  }
  function ko(e, t, l) {
    return l === void 0 || (_l & 1073741824) !== 0 && (pe & 261930) === 0 ? e.memoizedState = t : (e.memoizedState = l, e = Xm(), de.lanes |= e, Pl |= e, l);
  }
  function jd(e, t, l, n) {
    return wt(l, t) ? l : Kl.current !== null ? (e = ko(e, l, n), wt(e, t) || (Ie = !0), e) : (_l & 106) === 0 || (_l & 1073741824) !== 0 && (pe & 261930) === 0 ? (Ie = !0, e.memoizedState = l) : (e = Xm(), de.lanes |= e, Pl |= e, t);
  }
  function Hd(e, t, l, n, a) {
    var u = ne.p;
    ne.p = u !== 0 && 8 > u ? u : 8;
    var o = J.T, s = {};
    s.types = o !== null ? o.types : null, J.T = s, Yo(e, !1, t, l);
    try {
      var h = a(), x = J.S;
      if (x !== null && x(s, h), h !== null && typeof h == "object" && typeof h.then == "function") {
        var N = Zy(
          h,
          n
        );
        ou(
          e,
          t,
          N,
          Dt(e)
        );
      } else
        ou(
          e,
          t,
          n,
          Dt(e)
        );
    } catch (D) {
      ou(
        e,
        t,
        { then: function() {
        }, status: "rejected", reason: D },
        Dt()
      );
    } finally {
      ne.p = u, o !== null && s.types !== null && (o.types = s.types), J.T = o;
    }
  }
  function Wy() {
  }
  function Bo(e, t, l, n) {
    if (e.tag !== 5) throw Error(r(476));
    var a = kd(e).queue;
    Hd(
      e,
      a,
      t,
      Le,
      l === null ? Wy : function() {
        return Bd(e), l(n);
      }
    );
  }
  function kd(e) {
    var t = e.memoizedState;
    if (t !== null) return t;
    t = {
      memoizedState: Le,
      baseState: Le,
      baseQueue: null,
      queue: {
        pending: null,
        lanes: 0,
        dispatch: null,
        lastRenderedReducer: zl,
        lastRenderedState: Le
      },
      next: null
    };
    var l = {};
    return t.next = {
      memoizedState: l,
      baseState: l,
      baseQueue: null,
      queue: {
        pending: null,
        lanes: 0,
        dispatch: null,
        lastRenderedReducer: zl,
        lastRenderedState: l
      },
      next: null
    }, e.memoizedState = t, e = e.alternate, e !== null && (e.memoizedState = t), t;
  }
  function Bd(e) {
    var t = kd(e);
    t.next === null && (t = e.alternate.memoizedState), ou(
      e,
      t.next.queue,
      {},
      Dt()
    );
  }
  function Lo() {
    return ct(Aa);
  }
  function Ld() {
    return Ze().memoizedState;
  }
  function Yd() {
    return Ze().memoizedState;
  }
  function Py(e) {
    for (var t = e.return; t !== null; ) {
      switch (t.tag) {
        case 24:
        case 3:
          var l = Dt();
          e = Ql(l);
          var n = Zl(t, e, l);
          n !== null && (_t(n, t, l), lu(n, t, l)), t = { cache: mo() }, e.payload = t;
          return;
      }
      t = t.return;
    }
  }
  function e0(e, t, l) {
    var n = Dt();
    l = {
      lane: n,
      revertLane: 0,
      gesture: null,
      action: l,
      hasEagerState: !1,
      eagerState: null,
      next: null
    }, zi(e) ? Gd(t, l) : (l = no(e, t, l, n), l !== null && (_t(l, e, n), Vd(l, t, n)));
  }
  function qd(e, t, l) {
    var n = Dt();
    ou(e, t, l, n);
  }
  function ou(e, t, l, n) {
    var a = {
      lane: n,
      revertLane: 0,
      gesture: null,
      action: l,
      hasEagerState: !1,
      eagerState: null,
      next: null
    };
    if (zi(e)) Gd(t, a);
    else {
      var u = e.alternate;
      if (e.lanes === 0 && (u === null || u.lanes === 0) && (u = t.lastRenderedReducer, u !== null))
        try {
          var o = t.lastRenderedState, s = u(o, l);
          if (a.hasEagerState = !0, a.eagerState = s, wt(s, o))
            return li(e, t, a, 0), Me === null && ti(), !1;
        } catch {
        }
      if (l = no(e, t, a, n), l !== null)
        return _t(l, e, n), Vd(l, t, n), !0;
    }
    return !1;
  }
  function Yo(e, t, l, n) {
    if (n = {
      lane: 2,
      revertLane: Or(),
      gesture: null,
      action: n,
      hasEagerState: !1,
      eagerState: null,
      next: null
    }, zi(e)) {
      if (t) throw Error(r(479));
    } else
      t = no(
        e,
        l,
        n,
        2
      ), t !== null && _t(t, e, 2);
  }
  function zi(e) {
    var t = e.alternate;
    return e === de || t !== null && t === de;
  }
  function Gd(e, t) {
    ia = bi = !0;
    var l = e.pending;
    l === null ? t.next = t : (t.next = l.next, l.next = t), e.pending = t;
  }
  function Vd(e, t, l) {
    if ((l & 4194048) !== 0) {
      var n = t.lanes;
      n &= e.pendingLanes, l |= n, t.lanes = l, Vs(e, l);
    }
  }
  var Ci = {
    readContext: ct,
    use: Ei,
    useCallback: Xe,
    useContext: Xe,
    useEffect: Xe,
    useImperativeHandle: Xe,
    useLayoutEffect: Xe,
    useInsertionEffect: Xe,
    useMemo: Xe,
    useReducer: Xe,
    useRef: Xe,
    useState: Xe,
    useDebugValue: Xe,
    useDeferredValue: Xe,
    useTransition: Xe,
    useSyncExternalStore: Xe,
    useId: Xe,
    useHostTransitionStatus: Xe,
    useFormState: Xe,
    useActionState: Xe,
    useOptimistic: Xe,
    useMemoCache: Xe,
    useCacheRefresh: Xe,
    useEffectEvent: Xe
  }, Xd = {
    readContext: ct,
    use: Ei,
    useCallback: function(e, t) {
      return gt().memoizedState = [
        e,
        t === void 0 ? null : t
      ], e;
    },
    useContext: ct,
    useEffect: Ad,
    useImperativeHandle: function(e, t, l) {
      l = l != null ? l.concat([e]) : null, Ti(
        4194308,
        4,
        Rd.bind(null, t, e),
        l
      );
    },
    useLayoutEffect: function(e, t) {
      return Ti(4194308, 4, e, t);
    },
    useInsertionEffect: function(e, t) {
      Ti(4, 2, e, t);
    },
    useMemo: function(e, t) {
      var l = gt();
      t = t === void 0 ? null : t;
      var n = e();
      if (Nn) {
        Hl(!0);
        try {
          e();
        } finally {
          Hl(!1);
        }
      }
      return l.memoizedState = [n, t], n;
    },
    useReducer: function(e, t, l) {
      var n = gt();
      if (l !== void 0) {
        var a = l(t);
        if (Nn) {
          Hl(!0);
          try {
            l(t);
          } finally {
            Hl(!1);
          }
        }
      } else a = t;
      return n.memoizedState = n.baseState = a, e = {
        pending: null,
        lanes: 0,
        dispatch: null,
        lastRenderedReducer: e,
        lastRenderedState: a
      }, n.queue = e, e = e.dispatch = e0.bind(
        null,
        de,
        e
      ), [n.memoizedState, e];
    },
    useRef: function(e) {
      var t = gt();
      return e = { current: e }, t.memoizedState = e;
    },
    useState: function(e) {
      e = Mo(e);
      var t = e.queue, l = qd.bind(null, de, t);
      return t.dispatch = l, [e.memoizedState, l];
    },
    useDebugValue: Ho,
    useDeferredValue: function(e, t) {
      var l = gt();
      return ko(l, e, t);
    },
    useTransition: function() {
      var e = Mo(!1);
      return e = Hd.bind(
        null,
        de,
        e.queue,
        !0,
        !1
      ), gt().memoizedState = e, [!1, e];
    },
    useSyncExternalStore: function(e, t, l) {
      var n = de, a = gt();
      if (he) {
        if (l === void 0)
          throw Error(r(407));
        l = l();
      } else {
        if (l = t(), Me === null)
          throw Error(r(349));
        (pe & 127) !== 0 || fd(n, t, l);
      }
      a.memoizedState = l;
      var u = { value: l, getSnapshot: t };
      return a.queue = u, Ad(md.bind(null, n, u, e), [
        e
      ]), n.flags |= 2048, oa(
        9,
        { destroy: void 0 },
        dd.bind(
          null,
          n,
          u,
          l,
          t
        ),
        null
      ), l;
    },
    useId: function() {
      var e = gt(), t = Me.identifierPrefix;
      if (he) {
        var l = ul, n = al;
        l = (n & ~(1 << 32 - At(n) - 1)).toString(32) + l, t = "_" + t + "R_" + l, l = pi++, 0 < l && (t += "H" + l.toString(32)), t += "_";
      } else
        l = Ky++, t = "_" + t + "r_" + l.toString(32) + "_";
      return e.memoizedState = t;
    },
    useHostTransitionStatus: Lo,
    useFormState: xd,
    useActionState: xd,
    useOptimistic: function(e) {
      var t = gt();
      t.memoizedState = t.baseState = e;
      var l = {
        pending: null,
        lanes: 0,
        dispatch: null,
        lastRenderedReducer: null,
        lastRenderedState: null
      };
      return t.queue = l, t = Yo.bind(
        null,
        de,
        !0,
        l
      ), l.dispatch = t, [e, t];
    },
    useMemoCache: Oo,
    useCacheRefresh: function() {
      return gt().memoizedState = Py.bind(
        null,
        de
      );
    },
    useEffectEvent: function(e) {
      var t = gt(), l = { impl: e };
      return t.memoizedState = l, function() {
        if ((_e & 2) !== 0)
          throw Error(r(440));
        return l.impl.apply(void 0, arguments);
      };
    }
  }, Qd = {
    readContext: ct,
    use: Ei,
    useCallback: Md,
    useContext: ct,
    useEffect: jo,
    useImperativeHandle: Ud,
    useInsertionEffect: wd,
    useLayoutEffect: Od,
    useMemo: Dd,
    useReducer: xi,
    useRef: Cd,
    useState: function() {
      return xi(zl);
    },
    useDebugValue: Ho,
    useDeferredValue: function(e, t) {
      var l = Ze();
      return jd(
        l,
        Re.memoizedState,
        e,
        t
      );
    },
    useTransition: function() {
      var e = xi(zl)[0], t = Ze().memoizedState;
      return [
        typeof e == "boolean" ? e : cu(e),
        t
      ];
    },
    useSyncExternalStore: sd,
    useId: Ld,
    useHostTransitionStatus: Lo,
    useFormState: Td,
    useActionState: Td,
    useOptimistic: function(e, t) {
      var l = Ze();
      return gd(l, Re, e, t);
    },
    useMemoCache: Oo,
    useCacheRefresh: Yd,
    useEffectEvent: Nd
  }, t0 = {
    readContext: ct,
    use: Ei,
    useCallback: Md,
    useContext: ct,
    useEffect: jo,
    useImperativeHandle: Ud,
    useInsertionEffect: wd,
    useLayoutEffect: Od,
    useMemo: Dd,
    useReducer: Uo,
    useRef: Cd,
    useState: function() {
      return Uo(zl);
    },
    useDebugValue: Ho,
    useDeferredValue: function(e, t) {
      var l = Ze();
      return Re === null ? ko(l, e, t) : jd(
        l,
        Re.memoizedState,
        e,
        t
      );
    },
    useTransition: function() {
      var e = Uo(zl)[0], t = Ze().memoizedState;
      return [
        typeof e == "boolean" ? e : cu(e),
        t
      ];
    },
    useSyncExternalStore: sd,
    useId: Ld,
    useHostTransitionStatus: Lo,
    useFormState: zd,
    useActionState: zd,
    useOptimistic: function(e, t) {
      var l = Ze();
      return Re !== null ? gd(l, Re, e, t) : (l.baseState = e, [e, l.queue.dispatch]);
    },
    useMemoCache: Oo,
    useCacheRefresh: Yd,
    useEffectEvent: Nd
  };
  function qo(e, t, l, n) {
    t = e.memoizedState, l = l(n, t), l = l == null ? t : le({}, t, l), e.memoizedState = l, e.lanes === 0 && (e.updateQueue.baseState = l);
  }
  var Go = {
    enqueueSetState: function(e, t, l) {
      e = e._reactInternals;
      var n = Dt(), a = Ql(n);
      a.payload = t, l != null && (a.callback = l), t = Zl(e, a, n), t !== null && (_t(t, e, n), lu(t, e, n));
    },
    enqueueReplaceState: function(e, t, l) {
      e = e._reactInternals;
      var n = Dt(), a = Ql(n);
      a.tag = 1, a.payload = t, l != null && (a.callback = l), t = Zl(e, a, n), t !== null && (_t(t, e, n), lu(t, e, n));
    },
    enqueueForceUpdate: function(e, t) {
      e = e._reactInternals;
      var l = Dt(), n = Ql(l);
      n.tag = 2, t != null && (n.callback = t), t = Zl(e, n, l), t !== null && (_t(t, e, l), lu(t, e, l));
    }
  };
  function Zd(e, t, l, n, a, u, o) {
    return e = e.stateNode, typeof e.shouldComponentUpdate == "function" ? e.shouldComponentUpdate(n, u, o) : t.prototype && t.prototype.isPureReactComponent ? !Ja(l, n) || !Ja(a, u) : !0;
  }
  function Kd(e, t, l, n) {
    e = t.state, typeof t.componentWillReceiveProps == "function" && t.componentWillReceiveProps(l, n), typeof t.UNSAFE_componentWillReceiveProps == "function" && t.UNSAFE_componentWillReceiveProps(l, n), t.state !== e && Go.enqueueReplaceState(t, t.state, null);
  }
  function wn(e, t) {
    var l = t;
    if ("ref" in t) {
      l = {};
      for (var n in t)
        n !== "ref" && (l[n] = t[n]);
    }
    if (e = e.defaultProps) {
      l === t && (l = le({}, l));
      for (var a in e)
        l[a] === void 0 && (l[a] = e[a]);
    }
    return l;
  }
  function Jd(e) {
    ei(e);
  }
  function Id(e) {
    console.error(e);
  }
  function $d(e) {
    ei(e);
  }
  function Ai(e, t) {
    try {
      var l = e.onUncaughtError;
      l(t.value, { componentStack: t.stack });
    } catch (n) {
      setTimeout(function() {
        throw n;
      });
    }
  }
  function Fd(e, t, l) {
    try {
      var n = e.onCaughtError;
      n(l.value, {
        componentStack: l.stack,
        errorBoundary: t.tag === 1 ? t.stateNode : null
      });
    } catch (a) {
      setTimeout(function() {
        throw a;
      });
    }
  }
  function Vo(e, t, l) {
    return l = Ql(l), l.tag = 3, l.payload = { element: null }, l.callback = function() {
      Ai(e, t);
    }, l;
  }
  function Wd(e) {
    return e = Ql(e), e.tag = 3, e;
  }
  function Pd(e, t, l, n) {
    var a = l.type.getDerivedStateFromError;
    if (typeof a == "function") {
      var u = n.value;
      e.payload = function() {
        return a(u);
      }, e.callback = function() {
        Fd(t, l, n);
      };
    }
    var o = l.stateNode;
    o !== null && typeof o.componentDidCatch == "function" && (e.callback = function() {
      Fd(t, l, n), typeof a != "function" && (en === null ? en = /* @__PURE__ */ new Set([this]) : en.add(this));
      var s = n.stack;
      this.componentDidCatch(n.value, {
        componentStack: s !== null ? s : ""
      });
    });
  }
  function l0(e, t, l, n, a) {
    if (l.flags |= 32768, n !== null && typeof n == "object" && typeof n.then == "function") {
      if (t = l.alternate, t !== null && En(
        t,
        l,
        a,
        !0
      ), l = ot.current, l !== null) {
        switch (l.tag) {
          case 31:
          case 13:
          case 19:
            return ht === null ? Ji() : l.alternate === null && Qe === 0 && (Qe = 3), l.flags &= -257, l.flags |= 65536, l.lanes = a, n === mi ? l.flags |= 16384 : (t = l.updateQueue, t === null ? l.updateQueue = /* @__PURE__ */ new Set([n]) : t.add(n), Ar(e, n, a)), !1;
          case 22:
            return l.flags |= 65536, n === mi ? l.flags |= 16384 : (t = l.updateQueue, t === null ? (t = {
              transitions: null,
              markerInstances: null,
              retryQueue: /* @__PURE__ */ new Set([n])
            }, l.updateQueue = t) : (l = t.retryQueue, l === null ? t.retryQueue = /* @__PURE__ */ new Set([n]) : l.add(n)), Ar(e, n, a)), !1;
        }
        throw Error(r(435, l.tag));
      }
      return Ar(e, n, a), Ji(), !1;
    }
    if (he)
      return t = ot.current, t !== null ? ((t.flags & 65536) === 0 && (t.flags |= 256), t.flags |= 65536, t.lanes = a, n !== oo && (e = Error(r(422), { cause: n }), Fa(Yt(e, l)))) : (n !== oo && (t = Error(r(423), {
        cause: n
      }), Fa(
        Yt(t, l)
      )), e = e.current.alternate, e.flags |= 65536, a &= -a, e.lanes |= a, n = Yt(n, l), a = Vo(
        e.stateNode,
        n,
        a
      ), po(e, a), Qe !== 4 && (Qe = 2)), !1;
    var u = Error(r(520), { cause: n });
    if (u = Yt(u, l), gu === null ? gu = [u] : gu.push(u), Qe !== 4 && (Qe = 2), t === null) return !0;
    n = Yt(n, l), l = t;
    do {
      switch (l.tag) {
        case 3:
          return l.flags |= 65536, e = a & -a, l.lanes |= e, e = Vo(l.stateNode, n, e), po(l, e), !1;
        case 1:
          if (t = l.type, u = l.stateNode, (l.flags & 128) === 0 && (typeof t.getDerivedStateFromError == "function" || u !== null && typeof u.componentDidCatch == "function" && (en === null || !en.has(u))))
            return l.flags |= 65536, a &= -a, l.lanes |= a, a = Wd(a), Pd(
              a,
              e,
              l,
              n
            ), po(l, a), !1;
          break;
        case 22:
          if (l.memoizedState !== null)
            return l.flags |= 65536, !1;
      }
      l = l.return;
    } while (l !== null);
    return !1;
  }
  var Xo = Error(r(461)), Ie = !1;
  function We(e, t, l, n) {
    t.child = e === null ? nd(t, null, l, n) : An(
      t,
      e.child,
      l,
      n
    );
  }
  function em(e, t, l, n, a) {
    l = l.render;
    var u = t.ref;
    if ("ref" in n) {
      var o = {};
      for (var s in n)
        s !== "ref" && (o[s] = n[s]);
    } else o = n;
    return xn(t), n = Co(
      e,
      t,
      l,
      o,
      u,
      a
    ), s = Ao(), e !== null && !Ie ? (No(e, t, a), Cl(e, t, a)) : (he && s && ii(t), t.flags |= 1, We(e, t, n, a), t.child);
  }
  function tm(e, t, l, n, a) {
    if (e === null) {
      var u = l.type;
      return typeof u == "function" && !ao(u) && u.defaultProps === void 0 && l.compare === null ? (t.tag = 15, t.type = u, lm(
        e,
        t,
        u,
        n,
        a
      )) : (e = ai(
        l.type,
        null,
        n,
        t,
        t.mode,
        a
      ), e.ref = t.ref, e.return = t, t.child = e);
    }
    if (u = e.child, !Wo(e, a)) {
      var o = u.memoizedProps;
      if (l = l.compare, l = l !== null ? l : Ja, l(o, n) && e.ref === t.ref)
        return Cl(e, t, a);
    }
    return t.flags |= 1, e = Sl(u, n), e.ref = t.ref, e.return = t, t.child = e;
  }
  function lm(e, t, l, n, a) {
    if (e !== null) {
      var u = e.memoizedProps;
      if (Ja(u, n) && e.ref === t.ref)
        if (Ie = !1, t.pendingProps = n = u, Wo(e, a))
          (e.flags & 131072) !== 0 && (Ie = !0);
        else
          return t.lanes = e.lanes, Cl(e, t, a);
    }
    return Qo(
      e,
      t,
      l,
      n,
      a
    );
  }
  function nm(e, t, l, n) {
    var a = n.children, u = e !== null ? e.memoizedState : null;
    if (e === null && t.stateNode === null && (t.stateNode = {
      _visibility: 1,
      _pendingMarkers: null,
      _retryCache: null,
      _transitions: null
    }), n.mode === "hidden") {
      if ((t.flags & 128) !== 0) {
        if (u = u !== null ? u.baseLanes | l : l, e !== null) {
          for (n = t.child = e.child, a = 0; n !== null; )
            a = a | n.lanes | n.childLanes, n = n.sibling;
          n = a & ~u;
        } else n = 0, t.child = null;
        return am(
          e,
          t,
          u,
          l,
          n
        );
      }
      if ((l & 536870912) !== 0)
        t.memoizedState = { baseLanes: 0, cachePool: null }, e !== null && fi(
          t,
          u !== null ? u.cachePool : null
        ), u !== null ? id(t, u) : Eo(), cd(t);
      else
        return n = t.lanes = 536870912, am(
          e,
          t,
          u !== null ? u.baseLanes | l : l,
          l,
          n
        );
    } else
      u !== null ? (fi(t, u.cachePool), id(t, u), Il(), t.memoizedState = null) : (e !== null && fi(t, null), Eo(), Il());
    return We(e, t, a, l), t.child;
  }
  function ru(e, t) {
    return e !== null && e.tag === 22 || t.stateNode !== null || (t.stateNode = {
      _visibility: 1,
      _pendingMarkers: null,
      _retryCache: null,
      _transitions: null
    }), t.sibling;
  }
  function am(e, t, l, n, a) {
    var u = vo();
    return u = u === null ? null : { parent: Ke._currentValue, pool: u }, t.memoizedState = {
      baseLanes: l,
      cachePool: u
    }, e !== null && fi(t, null), Eo(), cd(t), e !== null && En(e, t, n, !0), t.childLanes = a, null;
  }
  function Ni(e, t) {
    return t = wi(
      { mode: t.mode, children: t.children },
      e.mode
    ), t.ref = e.ref, e.child = t, t.return = e, t;
  }
  function um(e, t, l) {
    return An(t, e.child, null, l), e = Ni(t, t.pendingProps), e.flags |= 2, Ot(t), t.memoizedState = null, e;
  }
  function n0(e, t, l) {
    var n = t.pendingProps, a = (t.flags & 128) !== 0;
    if (t.flags &= -129, e === null) {
      if (he) {
        if (n.mode === "hidden")
          return e = Ni(t, n), t.lanes = 536870912, e.memoizedState = { baseLanes: 0, cachePool: null }, ru(null, e);
        if (To(t), (e = He) ? (e = Rh(
          e,
          Vt
        ), e = e !== null && e.data === "&" ? e : null, e !== null && (t.memoizedState = {
          dehydrated: e,
          treeContext: Ll !== null ? { id: al, overflow: ul } : null,
          retryLane: 536870912,
          hydrationErrors: null
        }, l = Gf(e), l.return = t, t.child = l, tt = t, He = null)) : e = null, e === null) throw ql(t);
        return t.lanes = 536870912, null;
      }
      return Ni(t, n);
    }
    var u = e.memoizedState;
    if (u !== null) {
      var o = u.dehydrated;
      if (To(t), a)
        if (t.flags & 256)
          t.flags &= -257, t = um(
            e,
            t,
            l
          );
        else if (t.memoizedState !== null)
          t.child = e.child, t.flags |= 128, t = null;
        else throw Error(r(558));
      else if (Ie || En(e, t, l, !1), a = (l & e.childLanes) !== 0, Ie || a) {
        if (Kl.current === null) {
          if (n = Me, n !== null && (o = Xs(n, l), o !== 0 && o !== u.retryLane))
            throw u.retryLane = o, yn(e, o), _t(n, e, o), Xo;
          Ji();
        }
        t = um(
          e,
          t,
          l
        );
      } else
        e = u.treeContext, He = Qt(o.nextSibling), tt = t, he = !0, Yl = null, Vt = !1, e !== null && Qf(t, e), t = Ni(t, n), t.flags |= 134221824;
      return t;
    }
    return e = Sl(e.child, {
      mode: n.mode,
      children: n.children
    }), e.ref = t.ref, t.child = e, e.return = t, e;
  }
  function ra(e, t) {
    var l = t.ref;
    if (l === null)
      e !== null && e.ref !== null && (t.flags |= 4194816);
    else {
      if (typeof l != "function" && typeof l != "object")
        throw Error(r(284));
      (e === null || e.ref !== l) && (t.flags |= 4194816);
    }
  }
  function Qo(e, t, l, n, a) {
    return xn(t), l = Co(
      e,
      t,
      l,
      n,
      void 0,
      a
    ), n = Ao(), e !== null && !Ie ? (No(e, t, a), Cl(e, t, a)) : (he && n && ii(t), t.flags |= 1, We(e, t, l, a), t.child);
  }
  function im(e, t, l, n, a, u) {
    return xn(t), t.updateQueue = null, l = rd(
      t,
      n,
      l,
      a
    ), od(e), n = Ao(), e !== null && !Ie ? (No(e, t, u), Cl(e, t, u)) : (he && n && ii(t), t.flags |= 1, We(e, t, l, u), t.child);
  }
  function cm(e, t, l, n, a) {
    if (xn(t), t.stateNode === null) {
      var u = Pn, o = l.contextType;
      typeof o == "object" && o !== null && (u = ct(o)), u = new l(n, u), t.memoizedState = u.state !== null && u.state !== void 0 ? u.state : null, u.updater = Go, t.stateNode = u, u._reactInternals = t, u = t.stateNode, u.props = n, u.state = t.memoizedState, u.refs = {}, yo(t), o = l.contextType, u.context = typeof o == "object" && o !== null ? ct(o) : Pn, u.state = t.memoizedState, o = l.getDerivedStateFromProps, typeof o == "function" && (qo(
        t,
        l,
        o,
        n
      ), u.state = t.memoizedState), typeof l.getDerivedStateFromProps == "function" || typeof u.getSnapshotBeforeUpdate == "function" || typeof u.UNSAFE_componentWillMount != "function" && typeof u.componentWillMount != "function" || (o = u.state, typeof u.componentWillMount == "function" && u.componentWillMount(), typeof u.UNSAFE_componentWillMount == "function" && u.UNSAFE_componentWillMount(), o !== u.state && Go.enqueueReplaceState(u, u.state, null), au(t, n, u, a), nu(), u.state = t.memoizedState), typeof u.componentDidMount == "function" && (t.flags |= 4194308), n = !0;
    } else if (e === null) {
      u = t.stateNode;
      var s = t.memoizedProps, h = wn(l, s);
      u.props = h;
      var x = u.context, N = l.contextType;
      o = Pn, typeof N == "object" && N !== null && (o = ct(N));
      var D = l.getDerivedStateFromProps;
      N = typeof D == "function" || typeof u.getSnapshotBeforeUpdate == "function", s = t.pendingProps !== s, N || typeof u.UNSAFE_componentWillReceiveProps != "function" && typeof u.componentWillReceiveProps != "function" || (s || x !== o) && Kd(
        t,
        u,
        n,
        o
      ), Xl = !1;
      var S = t.memoizedState;
      u.state = S, au(t, n, u, a), nu(), x = t.memoizedState, s || S !== x || Xl ? (typeof D == "function" && (qo(
        t,
        l,
        D,
        n
      ), x = t.memoizedState), (h = Xl || Zd(
        t,
        l,
        h,
        n,
        S,
        x,
        o
      )) ? (N || typeof u.UNSAFE_componentWillMount != "function" && typeof u.componentWillMount != "function" || (typeof u.componentWillMount == "function" && u.componentWillMount(), typeof u.UNSAFE_componentWillMount == "function" && u.UNSAFE_componentWillMount()), typeof u.componentDidMount == "function" && (t.flags |= 4194308)) : (typeof u.componentDidMount == "function" && (t.flags |= 4194308), t.memoizedProps = n, t.memoizedState = x), u.props = n, u.state = x, u.context = o, n = h) : (typeof u.componentDidMount == "function" && (t.flags |= 4194308), n = !1);
    } else {
      u = t.stateNode, bo(e, t), o = t.memoizedProps, N = wn(l, o), u.props = N, D = t.pendingProps, S = u.context, x = l.contextType, h = Pn, typeof x == "object" && x !== null && (h = ct(x)), s = l.getDerivedStateFromProps, (x = typeof s == "function" || typeof u.getSnapshotBeforeUpdate == "function") || typeof u.UNSAFE_componentWillReceiveProps != "function" && typeof u.componentWillReceiveProps != "function" || (o !== D || S !== h) && Kd(
        t,
        u,
        n,
        h
      ), Xl = !1, S = t.memoizedState, u.state = S, au(t, n, u, a), nu();
      var A = t.memoizedState;
      o !== D || S !== A || Xl || e !== null && e.dependencies !== null && ri(e.dependencies) ? (typeof s == "function" && (qo(
        t,
        l,
        s,
        n
      ), A = t.memoizedState), (N = Xl || Zd(
        t,
        l,
        N,
        n,
        S,
        A,
        h
      ) || e !== null && e.dependencies !== null && ri(e.dependencies)) ? (x || typeof u.UNSAFE_componentWillUpdate != "function" && typeof u.componentWillUpdate != "function" || (typeof u.componentWillUpdate == "function" && u.componentWillUpdate(n, A, h), typeof u.UNSAFE_componentWillUpdate == "function" && u.UNSAFE_componentWillUpdate(
        n,
        A,
        h
      )), typeof u.componentDidUpdate == "function" && (t.flags |= 4), typeof u.getSnapshotBeforeUpdate == "function" && (t.flags |= 1024)) : (typeof u.componentDidUpdate != "function" || o === e.memoizedProps && S === e.memoizedState || (t.flags |= 4), typeof u.getSnapshotBeforeUpdate != "function" || o === e.memoizedProps && S === e.memoizedState || (t.flags |= 1024), t.memoizedProps = n, t.memoizedState = A), u.props = n, u.state = A, u.context = h, n = N) : (typeof u.componentDidUpdate != "function" || o === e.memoizedProps && S === e.memoizedState || (t.flags |= 4), typeof u.getSnapshotBeforeUpdate != "function" || o === e.memoizedProps && S === e.memoizedState || (t.flags |= 1024), n = !1);
    }
    return u = n, ra(e, t), n = (t.flags & 128) !== 0, u || n ? (u = t.stateNode, l = n && typeof l.getDerivedStateFromError != "function" ? null : u.render(), t.flags |= 1, e !== null && n ? (t.child = An(
      t,
      e.child,
      null,
      a
    ), t.child = An(
      t,
      null,
      l,
      a
    )) : We(e, t, l, a), t.memoizedState = u.state, e = t.child) : e = Cl(
      e,
      t,
      a
    ), e;
  }
  function om(e, t, l, n) {
    return pn(), t.flags |= 256, We(e, t, l, n), t.child;
  }
  var Zo = {
    dehydrated: null,
    treeContext: null,
    retryLane: 0,
    hydrationErrors: null
  };
  function Ko(e) {
    return { baseLanes: e, cachePool: Ff() };
  }
  function Jo(e, t, l) {
    return e = e !== null ? e.childLanes & ~l : 0, t && (e |= Mt), e;
  }
  function rm(e, t, l) {
    var n = t.pendingProps, a = !1, u = (t.flags & 128) !== 0, o;
    if ((o = u) || (o = e !== null && e.memoizedState === null ? !1 : (rt.current & 2) !== 0), o && (a = !0, t.flags &= -129), o = (t.flags & 32) !== 0, t.flags &= -33, e === null) {
      if (he) {
        if (a ? Jl(t) : Il(), (e = He) ? (e = Rh(
          e,
          Vt
        ), e = e !== null && e.data !== "&" ? e : null, e !== null && (t.memoizedState = {
          dehydrated: e,
          treeContext: Ll !== null ? { id: al, overflow: ul } : null,
          retryLane: 536870912,
          hydrationErrors: null
        }, l = Gf(e), l.return = t, t.child = l, tt = t, He = null)) : e = null, e === null) throw ql(t);
        return Kr(e) ? t.lanes = 32 : t.lanes = 536870912, null;
      }
      return u = n.children, n = n.fallback, a ? (Il(), a = t.mode, u = wi(
        { mode: "hidden", children: u },
        a
      ), n = bn(
        n,
        a,
        l,
        null
      ), u.return = t, n.return = t, u.sibling = n, t.child = u, n = t.child, n.memoizedState = Ko(l), n.childLanes = Jo(
        e,
        o,
        l
      ), t.memoizedState = Zo, ru(null, n)) : (Jl(t), Io(t, u));
    }
    var s = e.memoizedState;
    if (s !== null) {
      var h = s.dehydrated;
      if (h !== null)
        return a0(
          e,
          t,
          u,
          o,
          n,
          h,
          s,
          l
        );
    }
    return a ? (Il(), a = n.fallback, u = t.mode, s = e.child, h = s.sibling, n = Sl(s, {
      mode: "hidden",
      children: n.children
    }), n.subtreeFlags = s.subtreeFlags & 1206910976, h !== null ? a = Sl(h, a) : (a = bn(
      a,
      u,
      l,
      null
    ), a.flags |= 2), a.return = t, n.return = t, n.sibling = a, t.child = n, ru(null, n), n = t.child, a = e.child.memoizedState, a === null ? a = Ko(l) : (u = a.cachePool, u !== null ? (s = Ke._currentValue, u = u.parent !== s ? { parent: s, pool: s } : u) : u = Ff(), a = {
      baseLanes: a.baseLanes | l,
      cachePool: u
    }), n.memoizedState = a, n.childLanes = Jo(
      e,
      o,
      l
    ), t.memoizedState = Zo, ru(e.child, n)) : (Jl(t), l = e.child, e = l.sibling, l = Sl(l, {
      mode: "visible",
      children: n.children
    }), l.return = t, l.sibling = null, e !== null && (o = t.deletions, o === null ? (t.deletions = [e], t.flags |= 16) : o.push(e)), t.child = l, t.memoizedState = null, l);
  }
  function Io(e, t) {
    return t = wi(
      { mode: "visible", children: t },
      e.mode
    ), t.return = e, e.child = t;
  }
  function wi(e, t) {
    return e = St(22, e, null, t), e.lanes = 0, e;
  }
  function Oi(e, t, l) {
    return An(t, e.child, null, l), e = Io(
      t,
      t.pendingProps.children
    ), e.flags |= 2, t.memoizedState = null, e;
  }
  function a0(e, t, l, n, a, u, o, s) {
    if (l)
      return t.flags & 256 ? (Jl(t), t.flags &= -257, Oi(
        e,
        t,
        s
      )) : t.memoizedState !== null ? (Il(), t.child = e.child, t.flags |= 128, null) : (Il(), u = a.fallback, o = t.mode, a = wi(
        { mode: "visible", children: a.children },
        o
      ), u = bn(
        u,
        o,
        s,
        null
      ), u.flags |= 2, a.return = t, u.return = t, a.sibling = u, t.child = a, An(t, e.child, null, s), a = t.child, a.memoizedState = Ko(s), a.childLanes = Jo(
        e,
        n,
        s
      ), t.memoizedState = Zo, ru(null, a));
    if (Jl(t), Kr(u)) {
      if (n = u.nextSibling && u.nextSibling.dataset, n) var h = n.dgst;
      return n = h, n !== "" && (a = Error(r(419)), a.stack = "", a.digest = n, Fa({ value: a, source: null, stack: null })), Oi(
        e,
        t,
        s
      );
    }
    if (Ie || En(e, t, s, !1), n = (s & e.childLanes) !== 0, Ie || n) {
      if (Kl.current !== null)
        return Oi(
          e,
          t,
          s
        );
      if (n = Me, n !== null && (a = Xs(
        n,
        s
      ), a !== 0 && a !== o.retryLane))
        throw o.retryLane = a, yn(e, a), _t(n, e, a), Xo;
      return Zr(u) || Ji(), Oi(
        e,
        t,
        s
      );
    }
    return Zr(u) ? (t.flags |= 192, t.child = e.child, null) : (e = o.treeContext, He = Qt(u.nextSibling), tt = t, he = !0, Yl = null, Vt = !1, e !== null && Qf(t, e), t = Io(
      t,
      a.children
    ), t.flags |= 134221824, t);
  }
  function sm(e, t, l) {
    e.lanes |= t;
    var n = e.alternate;
    n !== null && (n.lanes |= t), oi(e.return, t, l);
  }
  function fm(e) {
    for (var t = null; e !== null; ) {
      var l = e.alternate;
      l !== null && yi(l) === null && (t = e), e = e.sibling;
    }
    return t;
  }
  function Ri(e, t, l, n, a, u) {
    var o = e.memoizedState;
    o === null ? e.memoizedState = {
      isBackwards: t,
      rendering: null,
      renderingStartTime: 0,
      last: n,
      tail: l,
      tailMode: a,
      treeForkCount: u
    } : (o.isBackwards = t, o.rendering = null, o.renderingStartTime = 0, o.last = n, o.tail = l, o.tailMode = a, o.treeForkCount = u);
  }
  function $o(e) {
    var t = e.child;
    for (e.child = null; t !== null; ) {
      var l = t.sibling;
      t.sibling = e.child, e.child = t, t = l;
    }
  }
  function Fo(e, t, l) {
    var n = t.pendingProps, a = n.revealOrder, u = n.tail;
    n = n.children;
    var o = rt.current;
    if (t.flags & 128)
      return uu(t, o), null;
    var s = (o & 2) !== 0;
    if (s ? (o = o & 1 | 2, t.flags |= 128) : o &= 1, uu(t, o), a === "backwards" && e !== null ? ($o(e), We(e, t, n, l), $o(e)) : We(e, t, n, l), n = he ? $a : 0, !s && e !== null && (e.flags & 128) !== 0)
      e: for (e = t.child; e !== null; ) {
        if (e.tag === 13)
          e.memoizedState !== null && sm(e, l, t);
        else if (e.tag === 19)
          sm(e, l, t);
        else if (e.child !== null) {
          e.child.return = e, e = e.child;
          continue;
        }
        if (e === t) break e;
        for (; e.sibling === null; ) {
          if (e.return === null || e.return === t)
            break e;
          e = e.return;
        }
        e.sibling.return = e.return, e = e.sibling;
      }
    switch (a) {
      case "backwards":
        l = fm(t.child), l === null ? (a = t.child, t.child = null) : (a = l.sibling, l.sibling = null, $o(t)), Ri(
          t,
          !0,
          a,
          null,
          u,
          n
        );
        break;
      case "unstable_legacy-backwards":
        for (l = null, a = t.child, t.child = null; a !== null; ) {
          if (e = a.alternate, e !== null && yi(e) === null) {
            t.child = a;
            break;
          }
          e = a.sibling, a.sibling = l, l = a, a = e;
        }
        Ri(
          t,
          !0,
          l,
          null,
          u,
          n
        );
        break;
      case "together":
        Ri(
          t,
          !1,
          null,
          null,
          void 0,
          n
        );
        break;
      case "independent":
        t.memoizedState = null;
        break;
      default:
        l = fm(t.child), l === null ? (a = t.child, t.child = null) : (a = l.sibling, l.sibling = null), Ri(
          t,
          !1,
          a,
          l,
          u,
          n
        );
    }
    return t.child;
  }
  function dm(e, t, l) {
    var n = t.pendingProps;
    return Gl(t, t.type, n.value), We(e, t, n.children, l), t.child;
  }
  function Cl(e, t, l) {
    if (e !== null && (t.dependencies = e.dependencies), Pl |= t.lanes, (l & t.childLanes) === 0)
      if (e !== null) {
        if (En(
          e,
          t,
          l,
          !1
        ), (l & t.childLanes) === 0)
          return null;
      } else return null;
    if (e !== null && t.child !== e.child)
      throw Error(r(153));
    if (t.child !== null) {
      for (e = t.child, l = Sl(e, e.pendingProps), t.child = l, l.return = t; e.sibling !== null; )
        e = e.sibling, l = l.sibling = Sl(e, e.pendingProps), l.return = t;
      l.sibling = null;
    }
    return t.child;
  }
  function Wo(e, t) {
    return (e.lanes & t) !== 0 ? !0 : (e = e.dependencies, !!(e !== null && ri(e)));
  }
  function u0(e, t, l) {
    switch (t.tag) {
      case 3:
        Hu(t, t.stateNode.containerInfo), Gl(t, Ke, e.memoizedState.cache), pn();
        break;
      case 27:
      case 5:
        _c(t);
        break;
      case 4:
        Hu(t, t.stateNode.containerInfo);
        break;
      case 10:
        Gl(
          t,
          t.type,
          t.memoizedProps.value
        );
        break;
      case 31:
        if (t.memoizedState !== null)
          return t.flags |= 128, To(t), null;
        break;
      case 13:
        var n = t.memoizedState;
        if (n !== null) {
          if (n.dehydrated !== null)
            return Jl(t), t.flags |= 128, null;
          n = En(
            e,
            t,
            l,
            !1
          );
          var a = t.child.childLanes;
          return n || (l & a) !== 0 ? rm(e, t, l) : (Jl(t), e = Cl(
            e,
            t,
            l
          ), e !== null ? e.sibling : null);
        }
        Jl(t);
        break;
      case 19:
        if (t.flags & 128)
          return Fo(
            e,
            t,
            l
          );
        if (a = (e.flags & 128) !== 0, n = (l & t.childLanes) !== 0, n || (En(
          e,
          t,
          l,
          !1
        ), n = (l & t.childLanes) !== 0), a) {
          if (n)
            return Fo(
              e,
              t,
              l
            );
          t.flags |= 128;
        }
        if (a = t.memoizedState, a !== null && (a.rendering = null, a.tail = null, a.lastEffect = null), uu(t, rt.current), n) break;
        return null;
      case 22:
        return t.lanes = 0, nm(
          e,
          t,
          l,
          t.pendingProps
        );
      case 24:
        Gl(t, Ke, e.memoizedState.cache);
    }
    return Cl(e, t, l);
  }
  function mm(e, t, l) {
    if (e !== null)
      if (e.memoizedProps !== t.pendingProps)
        Ie = !0;
      else {
        if (!Wo(e, l) && (t.flags & 128) === 0)
          return Ie = !1, u0(
            e,
            t,
            l
          );
        Ie = (e.flags & 131072) !== 0;
      }
    else
      Ie = !1, he && (t.flags & 1048576) !== 0 && Xf(t, $a, t.index);
    switch (t.lanes = 0, t.tag) {
      case 16:
        e: {
          var n = t.pendingProps;
          if (e = zn(t.elementType), t.type = e, typeof e == "function")
            ao(e) ? (n = wn(e, n), t.tag = 1, t = cm(
              null,
              t,
              e,
              n,
              l
            )) : (t.tag = 0, t = Qo(
              null,
              t,
              e,
              n,
              l
            ));
          else {
            if (e != null) {
              var a = e.$$typeof;
              if (a === X) {
                t.tag = 11, t = em(
                  null,
                  t,
                  e,
                  n,
                  l
                );
                break e;
              } else if (a === m) {
                t.tag = 14, t = tm(
                  null,
                  t,
                  e,
                  n,
                  l
                );
                break e;
              } else if (a === Ae) {
                t.tag = 10, t.type = e, t = dm(
                  null,
                  t,
                  l
                );
                break e;
              }
            }
            throw t = V(e) || e, Error(r(306, t, ""));
          }
        }
        return t;
      case 0:
        return Qo(
          e,
          t,
          t.type,
          t.pendingProps,
          l
        );
      case 1:
        return n = t.type, a = wn(
          n,
          t.pendingProps
        ), cm(
          e,
          t,
          n,
          a,
          l
        );
      case 3:
        e: {
          if (Hu(
            t,
            t.stateNode.containerInfo
          ), e === null) throw Error(r(387));
          n = t.pendingProps;
          var u = t.memoizedState;
          a = u.element, bo(e, t), au(t, n, null, l);
          var o = t.memoizedState;
          if (n = o.cache, Gl(t, Ke, n), n !== u.cache && fo(
            t,
            [Ke],
            l,
            !0
          ), nu(), n = o.element, u.isDehydrated)
            if (u = {
              element: n,
              isDehydrated: !1,
              cache: o.cache
            }, t.updateQueue.baseState = u, t.memoizedState = u, t.flags & 256) {
              t = om(
                e,
                t,
                n,
                l
              );
              break e;
            } else if (n !== a) {
              a = Yt(
                Error(r(424)),
                t
              ), Fa(a), t = om(
                e,
                t,
                n,
                l
              );
              break e;
            } else
              for (e = t.stateNode.containerInfo, e.nodeType === 9 ? e = e.body : e = e.nodeName === "HTML" ? e.ownerDocument.body : e, He = Qt(e.firstChild), tt = t, he = !0, Yl = null, Vt = !0, l = nd(
                t,
                null,
                n,
                l
              ), t.child = l; l; )
                l.flags = l.flags & -3 | 134221824, l = l.sibling;
          else {
            if (pn(), n === a) {
              t = Cl(
                e,
                t,
                l
              );
              break e;
            }
            We(e, t, n, l);
          }
          t = t.child;
        }
        return t;
      case 26:
        return ra(e, t), e === null ? (l = Bh(
          t.type,
          null,
          t.pendingProps,
          null
        )) ? t.memoizedState = l : he || (t.stateNode = yh(
          t.type,
          t.pendingProps,
          Dl.current,
          t
        )) : t.memoizedState = Bh(
          t.type,
          e.memoizedProps,
          t.pendingProps,
          e.memoizedState
        ), null;
      case 27:
        return _c(t), e === null && he && (n = t.stateNode = Dh(
          t.type,
          t.pendingProps,
          Dl.current
        ), tt = t, Vt = !0, a = He, nn(t.type) ? (Jr = a, He = Qt(n.firstChild)) : He = a), We(
          e,
          t,
          t.pendingProps.children,
          l
        ), ra(e, t), e === null && (t.flags |= 4194304), t.child;
      case 5:
        return e === null && he && ((a = n = He) && (n = P0(
          n,
          t.type,
          t.pendingProps,
          Vt
        ), n !== null ? (t.stateNode = n, tt = t, He = Qt(n.firstChild), Vt = !1, a = !0) : a = !1), a || ql(t)), _c(t), a = t.type, u = t.pendingProps, o = e !== null ? e.memoizedProps : null, n = u.children, Lr(a, u) ? n = null : o !== null && Lr(a, o) && (t.flags |= 32), t.memoizedState !== null && (a = Co(
          e,
          t,
          Jy,
          null,
          null,
          l
        ), Aa._currentValue = a), ra(e, t), We(e, t, n, l), t.child;
      case 6:
        return e === null && he && ((e = l = He) && (l = eb(
          l,
          t.pendingProps,
          Vt
        ), l !== null ? (t.stateNode = l, tt = t, He = null, e = !0) : e = !1), e || ql(t)), null;
      case 13:
        return rm(e, t, l);
      case 4:
        return Hu(
          t,
          t.stateNode.containerInfo
        ), n = t.pendingProps, e === null ? t.child = An(
          t,
          null,
          n,
          l
        ) : We(e, t, n, l), t.child;
      case 11:
        return em(
          e,
          t,
          t.type,
          t.pendingProps,
          l
        );
      case 7:
        return n = t.pendingProps, ra(e, t), We(e, t, n, l), t.child;
      case 8:
        return We(
          e,
          t,
          t.pendingProps.children,
          l
        ), t.child;
      case 12:
        return We(
          e,
          t,
          t.pendingProps.children,
          l
        ), t.child;
      case 10:
        return dm(e, t, l);
      case 9:
        return a = t.type._context, n = t.pendingProps.children, xn(t), a = ct(a), n = n(a), t.flags |= 1, We(e, t, n, l), t.child;
      case 14:
        return tm(
          e,
          t,
          t.type,
          t.pendingProps,
          l
        );
      case 15:
        return lm(
          e,
          t,
          t.type,
          t.pendingProps,
          l
        );
      case 19:
        return Fo(e, t, l);
      case 31:
        return n0(e, t, l);
      case 22:
        return nm(
          e,
          t,
          l,
          t.pendingProps
        );
      case 24:
        return xn(t), n = ct(Ke), e === null ? (a = vo(), a === null && (a = Me, u = mo(), a.pooledCache = u, u.refCount++, u !== null && (a.pooledCacheLanes |= l), a = u), t.memoizedState = { parent: n, cache: a }, yo(t), Gl(t, Ke, a)) : ((e.lanes & l) !== 0 && (bo(e, t), au(t, null, null, l), nu()), a = e.memoizedState, u = t.memoizedState, a.parent !== n ? (a = { parent: n, cache: n }, t.memoizedState = a, t.lanes === 0 && (t.memoizedState = t.updateQueue.baseState = a), Gl(t, Ke, n)) : (n = u.cache, Gl(t, Ke, n), n !== a.cache && fo(
          t,
          [Ke],
          l,
          !0
        ))), We(
          e,
          t,
          t.pendingProps.children,
          l
        ), t.child;
      case 30:
        return t.stateNode === null && (t.stateNode = {
          autoName: null,
          paired: null,
          clones: null,
          ref: null
        }), n = t.pendingProps, n.name != null && n.name !== "auto" ? t.flags |= e === null ? 18882560 : 18874368 : he && ii(t), e !== null && e.memoizedProps.name !== n.name ? t.flags |= 4194816 : ra(e, t), We(e, t, n.children, l), t.child;
      case 29:
        throw t.pendingProps;
    }
    throw Error(r(156, t.tag));
  }
  function Al(e) {
    e.flags |= 4;
  }
  function Po(e, t, l, n, a) {
    var u;
    if ((u = (e.mode & 32) !== 0) && (u = l === null ? Gh(t, n) : Gh(t, n) && (n.src !== l.src || n.srcSet !== l.srcSet)), u) {
      if (e.flags |= 16777216, (a & 335544128) === a)
        if (e.stateNode.complete) e.flags |= 8192;
        else if (Jm()) e.flags |= 8192;
        else
          throw Cn = mi, go;
    } else e.flags &= -16777217;
  }
  function hm(e, t) {
    if (t.type !== "stylesheet" || (t.state.loading & 4) !== 0)
      e.flags &= -16777217;
    else if (e.flags |= 16777216, !Vh(t))
      if (Jm()) e.flags |= 8192;
      else
        throw Cn = mi, go;
  }
  function Ui(e, t) {
    t !== null && (e.flags |= 4), e.flags & 16384 && (t = e.tag !== 22 ? qs() : 536870912, e.lanes |= t, ha |= t);
  }
  function su(e, t) {
    if (!he)
      switch (e.tailMode) {
        case "visible":
          break;
        case "collapsed":
          for (var l = e.tail, n = null; l !== null; )
            l.alternate !== null && (n = l), l = l.sibling;
          n === null ? t || e.tail === null ? e.tail = null : e.tail.sibling = null : n.sibling = null;
          break;
        default:
          for (t = e.tail, l = null; t !== null; )
            t.alternate !== null && (l = t), t = t.sibling;
          l === null ? e.tail = null : l.sibling = null;
      }
  }
  function ke(e) {
    var t = e.alternate !== null && e.alternate.child === e.child, l = 0, n = 0;
    if (t)
      for (var a = e.child; a !== null; )
        l |= a.lanes | a.childLanes, n |= a.subtreeFlags & 1206910976, n |= a.flags & 1206910976, a.return = e, a = a.sibling;
    else
      for (a = e.child; a !== null; )
        l |= a.lanes | a.childLanes, n |= a.subtreeFlags, n |= a.flags, a.return = e, a = a.sibling;
    return e.subtreeFlags |= n, e.childLanes = l, t;
  }
  function i0(e, t, l) {
    var n = t.pendingProps;
    switch (co(t), t.tag) {
      case 16:
      case 15:
      case 0:
      case 11:
      case 7:
      case 8:
      case 12:
      case 9:
      case 14:
        return ke(t), null;
      case 1:
        return ke(t), null;
      case 3:
        return l = t.stateNode, n = null, e !== null && (n = e.memoizedState.cache), t.memoizedState.cache !== n && (t.flags |= 2048), Tl(Ke), Yn(), l.pendingContext && (l.context = l.pendingContext, l.pendingContext = null), (e === null || e.child === null) && (la(t) ? Al(t) : e === null || e.memoizedState.isDehydrated && (t.flags & 256) === 0 || (t.flags |= 1024, ro())), ke(t), null;
      case 26:
        var a = t.type, u = t.memoizedState;
        return e === null ? (Al(t), u !== null ? (ke(t), hm(t, u)) : (ke(t), Po(
          t,
          a,
          null,
          n,
          l
        ))) : u ? u !== e.memoizedState ? (Al(t), ke(t), hm(t, u)) : (ke(t), t.flags &= -16777217) : (e = e.memoizedProps, e !== n && Al(t), ke(t), Po(
          t,
          a,
          e,
          n,
          l
        )), null;
      case 27:
        if (ku(t), l = Dl.current, a = t.type, e !== null && t.stateNode != null)
          e.memoizedProps !== n && Al(t);
        else {
          if (!n) {
            if (t.stateNode === null)
              throw Error(r(166));
            return ke(t), t.subtreeFlags &= -33554433, null;
          }
          e = ll.current, la(t) ? Zf(t) : (e = Dh(a, n, l), t.stateNode = e, Al(t));
        }
        return ke(t), t.subtreeFlags &= -33554433, null;
      case 5:
        if (ku(t), a = t.type, e !== null && t.stateNode != null)
          e.memoizedProps !== n && Al(t);
        else {
          if (!n) {
            if (t.stateNode === null)
              throw Error(r(166));
            return ke(t), t.subtreeFlags &= -33554433, null;
          }
          if (u = ll.current, la(t))
            Zf(t);
          else {
            var o = Eu(
              Dl.current
            );
            switch (u) {
              case 1:
                u = o.createElementNS(
                  "http://www.w3.org/2000/svg",
                  a
                );
                break;
              case 2:
                u = o.createElementNS(
                  "http://www.w3.org/1998/Math/MathML",
                  a
                );
                break;
              default:
                switch (a) {
                  case "svg":
                    u = o.createElementNS(
                      "http://www.w3.org/2000/svg",
                      a
                    );
                    break;
                  case "math":
                    u = o.createElementNS(
                      "http://www.w3.org/1998/Math/MathML",
                      a
                    );
                    break;
                  case "script":
                    u = o.createElement("div"), u.innerHTML = "<script><\/script>", u = u.removeChild(
                      u.firstChild
                    );
                    break;
                  case "select":
                    u = typeof n.is == "string" ? o.createElement("select", {
                      is: n.is
                    }) : o.createElement("select"), n.multiple ? u.multiple = !0 : n.size && (u.size = n.size);
                    break;
                  default:
                    u = typeof n.is == "string" ? o.createElement(a, { is: n.is }) : o.createElement(a);
                }
            }
            u[it] = t, u[pt] = n;
            e: for (o = t.child; o !== null; ) {
              if (o.tag === 5 || o.tag === 6)
                u.appendChild(o.stateNode);
              else if (o.tag !== 4 && o.tag !== 27 && o.child !== null) {
                o.child.return = o, o = o.child;
                continue;
              }
              if (o === t) break e;
              for (; o.sibling === null; ) {
                if (o.return === null || o.return === t)
                  break e;
                o = o.return;
              }
              o.sibling.return = o.return, o = o.sibling;
            }
            t.stateNode = u;
            e: switch (ft(u, a, n), a) {
              case "button":
              case "input":
              case "select":
              case "textarea":
                n = !!n.autoFocus;
                break e;
              case "img":
                n = !0;
                break e;
              default:
                n = !1;
            }
            n && Al(t);
          }
        }
        return ke(t), t.subtreeFlags &= -33554433, Po(
          t,
          t.type,
          e === null ? null : e.memoizedProps,
          t.pendingProps,
          l
        ), null;
      case 6:
        if (e && t.stateNode != null)
          e.memoizedProps !== n && Al(t);
        else {
          if (typeof n != "string" && t.stateNode === null)
            throw Error(r(166));
          if (e = Dl.current, la(t)) {
            if (e = t.stateNode, l = t.memoizedProps, n = null, a = tt, a !== null)
              switch (a.tag) {
                case 27:
                case 5:
                  n = a.memoizedProps;
              }
            e[it] = t, e = !!(e.nodeValue === l || n !== null && n.suppressHydrationWarning === !0 || mh(e.nodeValue, l)), e || ql(t, !0);
          } else
            e = Eu(e).createTextNode(
              n
            ), e[it] = t, t.stateNode = e;
        }
        return ke(t), null;
      case 31:
        if (l = t.memoizedState, e === null || e.memoizedState !== null) {
          if (n = la(t), l !== null) {
            if (e === null) {
              if (!n) throw Error(r(318));
              if (e = t.memoizedState, e = e !== null ? e.dehydrated : null, !e) throw Error(r(557));
              e[it] = t;
            } else
              pn(), (t.flags & 128) === 0 && (t.memoizedState = null), t.flags |= 4;
            ke(t), e = !1;
          } else
            l = ro(), e !== null && e.memoizedState !== null && (e.memoizedState.hydrationErrors = l), e = !0;
          if (!e)
            return t.flags & 256 ? (Ot(t), t) : (Ot(t), null);
          if ((t.flags & 128) !== 0)
            throw Error(r(558));
        }
        return ke(t), null;
      case 13:
        if (n = t.memoizedState, e === null || e.memoizedState !== null && e.memoizedState.dehydrated !== null) {
          if (a = la(t), n !== null && n.dehydrated !== null) {
            if (e === null) {
              if (!a) throw Error(r(318));
              if (a = t.memoizedState, a = a !== null ? a.dehydrated : null, !a) throw Error(r(317));
              a[it] = t;
            } else
              pn(), (t.flags & 128) === 0 && (t.memoizedState = null), t.flags |= 4;
            ke(t), a = !1;
          } else
            a = ro(), e !== null && e.memoizedState !== null && (e.memoizedState.hydrationErrors = a), a = !0;
          if (!a)
            return t.flags & 256 ? (Ot(t), t) : (Ot(t), null);
        }
        return Ot(t), (t.flags & 128) !== 0 ? (t.lanes = l, t) : (l = n !== null, e = e !== null && e.memoizedState !== null, l && (n = t.child, a = null, n.alternate !== null && n.alternate.memoizedState !== null && n.alternate.memoizedState.cachePool !== null && (a = n.alternate.memoizedState.cachePool.pool), u = null, n.memoizedState !== null && n.memoizedState.cachePool !== null && (u = n.memoizedState.cachePool.pool), u !== a && (n.flags |= 2048)), l !== e && l && (t.child.flags |= 8192), Ui(t, t.updateQueue), ke(t), null);
      case 4:
        return Yn(), e === null && Dr(t.stateNode.containerInfo), t.flags |= 67108864, ke(t), null;
      case 10:
        return Tl(t.type), ke(t), null;
      case 19:
        if (_o(t), n = t.memoizedState, n === null) return ke(t), null;
        if (a = (t.flags & 128) !== 0, u = n.rendering, u === null)
          if (a) su(n, !1);
          else {
            if (Qe !== 0 || e !== null && (e.flags & 128) !== 0)
              for (e = t.child; e !== null; ) {
                if (u = yi(e), u !== null) {
                  for (t.flags |= 128, su(n, !1), e = u.updateQueue, t.updateQueue = e, Ui(t, e), t.subtreeFlags = 0, e = l, l = t.child; l !== null; )
                    qf(l, e), l = l.sibling;
                  return uu(
                    t,
                    rt.current & 1 | 2
                  ), he && El(t, n.treeForkCount), t.child;
                }
                e = e.sibling;
              }
            n.tail !== null && zt() > Xi && (t.flags |= 128, a = !0, su(n, !1), t.lanes = 4194304);
          }
        else {
          if (!a)
            if (e = yi(u), e !== null) {
              if (t.flags |= 128, a = !0, e = e.updateQueue, t.updateQueue = e, Ui(t, e), su(n, !0), n.tail === null && n.tailMode !== "collapsed" && n.tailMode !== "visible" && !u.alternate && !he)
                return ke(t), null;
            } else
              2 * zt() - n.renderingStartTime > Xi && l !== 536870912 && (t.flags |= 128, a = !0, su(n, !1), t.lanes = 4194304);
          n.isBackwards ? (u.sibling = t.child, t.child = u) : (e = n.last, e !== null ? e.sibling = u : t.child = u, n.last = u);
        }
        if (n.tail !== null) {
          e = n.tail;
          e: {
            for (l = e; l !== null; ) {
              if (l.alternate !== null) {
                l = !1;
                break e;
              }
              l = l.sibling;
            }
            l = !0;
          }
          return n.rendering = e, n.tail = e.sibling, n.renderingStartTime = zt(), e.sibling = null, u = rt.current, u = a ? u & 1 | 2 : u & 1, n.tailMode === "visible" || n.tailMode === "collapsed" || !l || he ? uu(t, u) : (l = u, je(ot, t), je(rt, l), ht === null && (ht = t)), he && El(t, n.treeForkCount), e;
        }
        return ke(t), null;
      case 22:
      case 23:
        return Ot(t), xo(), n = t.memoizedState !== null, e !== null ? e.memoizedState !== null !== n && (t.flags |= 8192) : n && (t.flags |= 8192), n ? (l & 536870912) !== 0 && (t.flags & 128) === 0 && (ke(t), t.subtreeFlags & 6 && (t.flags |= 8192)) : ke(t), l = t.updateQueue, l !== null && Ui(t, l.retryQueue), l = null, e !== null && e.memoizedState !== null && e.memoizedState.cachePool !== null && (l = e.memoizedState.cachePool.pool), n = null, t.memoizedState !== null && t.memoizedState.cachePool !== null && (n = t.memoizedState.cachePool.pool), n !== l && (t.flags |= 2048), e !== null && ut(_n), null;
      case 24:
        return l = null, e !== null && (l = e.memoizedState.cache), t.memoizedState.cache !== l && (t.flags |= 2048), Tl(Ke), ke(t), null;
      case 25:
        return null;
      case 30:
        return t.flags |= 33554432, ke(t), null;
    }
    throw Error(r(156, t.tag));
  }
  function c0(e, t) {
    switch (co(t), t.tag) {
      case 1:
        return e = t.flags, e & 65536 ? (t.flags = e & -65537 | 128, t) : null;
      case 3:
        return Tl(Ke), Yn(), e = t.flags, (e & 65536) !== 0 && (e & 128) === 0 ? (t.flags = e & -65537 | 128, t) : null;
      case 26:
      case 27:
      case 5:
        return ku(t), null;
      case 31:
        if (t.memoizedState !== null) {
          if (Ot(t), t.alternate === null)
            throw Error(r(340));
          pn();
        }
        return e = t.flags, e & 65536 ? (t.flags = e & -65537 | 128, t) : null;
      case 13:
        if (Ot(t), e = t.memoizedState, e !== null && e.dehydrated !== null) {
          if (t.alternate === null)
            throw Error(r(340));
          pn();
        }
        return e = t.flags, e & 65536 ? (t.flags = e & -65537 | 128, t) : null;
      case 19:
        return _o(t), e = t.flags, e & 65536 ? (t.flags = e & -65537 | 128, e = t.memoizedState, e !== null && (e.rendering = null, e.tail = null), t.flags |= 4, t) : null;
      case 4:
        return Yn(), null;
      case 10:
        return Tl(t.type), null;
      case 22:
      case 23:
        return Ot(t), xo(), e !== null && ut(_n), e = t.flags, e & 65536 ? (t.flags = e & -65537 | 128, t) : null;
      case 24:
        return Tl(Ke), null;
      case 25:
        return null;
      default:
        return null;
    }
  }
  function vm(e, t) {
    switch (co(t), t.tag) {
      case 3:
        Tl(Ke), Yn();
        break;
      case 26:
      case 27:
      case 5:
        ku(t);
        break;
      case 4:
        Yn();
        break;
      case 31:
        t.memoizedState !== null && Ot(t);
        break;
      case 13:
        Ot(t);
        break;
      case 19:
        _o(t);
        break;
      case 10:
        Tl(t.type);
        break;
      case 22:
      case 23:
        Ot(t), xo(), e !== null && ut(_n);
        break;
      case 24:
        Tl(Ke);
    }
  }
  function fu(e, t) {
    try {
      var l = t.updateQueue, n = l !== null ? l.lastEffect : null;
      if (n !== null) {
        var a = n.next;
        l = a;
        do {
          if ((l.tag & e) === e) {
            n = void 0;
            var u = l.create, o = l.inst;
            n = u(), o.destroy = n;
          }
          l = l.next;
        } while (l !== a);
      }
    } catch (s) {
      we(t, t.return, s);
    }
  }
  function $l(e, t, l) {
    try {
      var n = t.updateQueue, a = n !== null ? n.lastEffect : null;
      if (a !== null) {
        var u = a.next;
        n = u;
        do {
          if ((n.tag & e) === e) {
            var o = n.inst, s = o.destroy;
            if (s !== void 0) {
              o.destroy = void 0, a = t;
              var h = l, x = s;
              try {
                x();
              } catch (N) {
                we(
                  a,
                  h,
                  N
                );
              }
            }
          }
          n = n.next;
        } while (n !== u);
      }
    } catch (N) {
      we(t, t.return, N);
    }
  }
  function gm(e) {
    var t = e.updateQueue;
    if (t !== null) {
      var l = e.stateNode;
      try {
        ud(t, l);
      } catch (n) {
        we(e, e.return, n);
      }
    }
  }
  function ym(e, t, l) {
    l.props = wn(
      e.type,
      e.memoizedProps
    ), l.state = e.memoizedState;
    try {
      l.componentWillUnmount();
    } catch (n) {
      we(e, t, n);
    }
  }
  function il(e, t) {
    try {
      var l = e.ref;
      if (l !== null) {
        switch (e.tag) {
          case 26:
          case 27:
          case 5:
            var n = e.stateNode;
            break;
          case 30:
            var a = e.stateNode, u = bl(e.memoizedProps, a);
            (a.ref === null || a.ref.name !== u) && (a.ref = _h(u)), n = a.ref;
            break;
          case 7:
            if (e.stateNode === null) {
              var o = new jt(e);
              p(
                e.child,
                !1,
                F0,
                o,
                void 0,
                void 0
              ), e.stateNode = o;
            }
            n = e.stateNode;
            break;
          default:
            n = e.stateNode;
        }
        typeof l == "function" ? e.refCleanup = l(n) : l.current = n;
      }
    } catch (s) {
      we(e, t, s);
    }
  }
  function st(e, t) {
    var l = e.ref, n = e.refCleanup;
    if (l !== null)
      if (typeof n == "function")
        try {
          n();
        } catch (a) {
          we(e, t, a);
        } finally {
          e.refCleanup = null, e = e.alternate, e != null && (e.refCleanup = null);
        }
      else if (typeof l == "function")
        try {
          l(null);
        } catch (a) {
          we(e, t, a);
        }
      else l.current = null;
  }
  function Mi(e, t) {
    if ((e.tag === 5 || e.tag === 27 || e.tag === 6) && e.alternate === null && t !== null)
      for (var l = 0; l < t.length; l++)
        Oh(
          e.stateNode,
          t[l]
        );
  }
  function bm(e) {
    for (var t = e.return; t !== null && (tr(t) && Oh(e.stateNode, t.stateNode), !er(t)); )
      t = t.return;
  }
  function du(e) {
    for (var t = e.return; t !== null && (tr(t) && W0(e.stateNode, t.stateNode), !er(t)); )
      t = t.return;
  }
  function er(e) {
    return e.tag === 5 || e.tag === 3 || e.tag === 27;
  }
  function tr(e) {
    return e && e.tag === 7 && e.stateNode !== null;
  }
  function lr(e) {
    var t = e.type, l = e.memoizedProps, n = e.stateNode;
    try {
      e: switch (t) {
        case "button":
        case "input":
        case "select":
        case "textarea":
          l.autoFocus && n.focus();
          break e;
        case "img":
          l.src ? n.src = l.src : l.srcSet && (n.srcset = l.srcSet);
      }
    } catch (a) {
      we(e, e.return, a);
    }
  }
  function nr(e, t, l) {
    try {
      var n = e.stateNode;
      M0(n, e.type, l, t), n[pt] = t;
    } catch (a) {
      we(e, e.return, a);
    }
  }
  function pm(e) {
    return e.tag === 5 || e.tag === 3 || e.tag === 26 || e.tag === 27 && nn(e.type) || e.tag === 4;
  }
  function ar(e) {
    e: for (; ; ) {
      for (; e.sibling === null; ) {
        if (e.return === null || pm(e.return)) return null;
        e = e.return;
      }
      for (e.sibling.return = e.return, e = e.sibling; e.tag !== 5 && e.tag !== 6 && e.tag !== 18; ) {
        if (e.tag === 27 && nn(e.type) || e.flags & 2 || e.child === null || e.tag === 4) continue e;
        e.child.return = e, e = e.child;
      }
      if (!(e.flags & 2)) return e.stateNode;
    }
  }
  function ur(e, t, l, n) {
    var a = e.tag;
    if (a === 5 || a === 6)
      a = e.stateNode, t ? (l.nodeType === 9 ? l.body : l.nodeName === "HTML" ? l.ownerDocument.body : l).insertBefore(a, t) : (t = l.nodeType === 9 ? l.body : l.nodeName === "HTML" ? l.ownerDocument.body : l, t.appendChild(a), l = l._reactRootContainer, l != null || t.onclick !== null || (t.onclick = nl)), Mi(e, n), Te = !0;
    else if (a !== 4 && (a === 27 && (Mi(e, n), n = null, nn(e.type) && (l = e.stateNode, t = null)), e = e.child, e !== null))
      for (ur(
        e,
        t,
        l,
        n
      ), e = e.sibling; e !== null; )
        ur(
          e,
          t,
          l,
          n
        ), e = e.sibling;
  }
  function Di(e, t, l, n) {
    var a = e.tag;
    if (a === 5 || a === 6)
      a = e.stateNode, t ? l.insertBefore(a, t) : l.appendChild(a), Mi(e, n), Te = !0;
    else if (a !== 4 && (a === 27 && (Mi(e, n), n = null, nn(e.type) && (l = e.stateNode)), e = e.child, e !== null))
      for (Di(
        e,
        t,
        l,
        n
      ), e = e.sibling; e !== null; )
        Di(
          e,
          t,
          l,
          n
        ), e = e.sibling;
  }
  function Sm(e) {
    var t = e.stateNode, l = e.memoizedProps;
    try {
      for (var n = e.type, a = t.attributes; a.length; )
        t.removeAttributeNode(a[0]);
      ft(t, n, l), t[it] = e, t[pt] = l;
    } catch (u) {
      we(e, e.return, u);
    }
  }
  var ji = !1, Rt = null;
  function Em(e) {
    (e.tag === 30 || (e.subtreeFlags & 33554432) !== 0) && (ji = !0);
  }
  var cl = null;
  function xm() {
    var e = cl;
    return cl = null, e;
  }
  var Et = 0;
  function sa(e, t, l, n, a) {
    return Et = 0, Tm(
      e.child,
      t,
      l,
      n,
      a
    );
  }
  function Tm(e, t, l, n, a) {
    for (var u = !1; e !== null; ) {
      if (e.tag === 5) {
        var o = e.stateNode;
        if (n !== null) {
          var s = Gr(o);
          n.push(s), s.view && (u = !0);
        } else
          u || Gr(o).view && (u = !0);
        ji = !0, xh(
          o,
          Et === 0 ? t : t + "_" + Et,
          l
        ), Et++;
      } else (e.tag !== 22 || e.memoizedState === null) && (e.tag === 30 && a || Tm(
        e.child,
        t,
        l,
        n,
        a
      ) && (u = !0));
      e = e.sibling;
    }
    return u;
  }
  function ol(e, t) {
    for (; e !== null; )
      e.tag === 5 ? Th(e.stateNode, e.memoizedProps) : (e.tag !== 22 || e.memoizedState === null) && (e.tag === 30 && t || ol(
        e.child,
        t
      )), e = e.sibling;
  }
  function Hi(e) {
    if ((e.subtreeFlags & 18874368) !== 0)
      for (e = e.child; e !== null; ) {
        if ((e.tag !== 22 || e.memoizedState === null) && (Hi(e), e.tag === 30 && (e.flags & 18874368) !== 0 && e.stateNode.paired)) {
          var t = e.memoizedProps;
          if (t.name == null || t.name === "auto")
            throw Error(r(544));
          var l = t.name;
          t = pl(t.default, t.share), t !== "none" && (sa(
            e,
            l,
            t,
            null,
            !1
          ) || ol(e.child, !1));
        }
        e = e.sibling;
      }
  }
  function ir(e, t) {
    if (e.tag === 30) {
      var l = e.stateNode, n = e.memoizedProps, a = bl(n, l), u = pl(
        n.default,
        l.paired ? n.share : n.enter
      );
      u !== "none" ? sa(e, a, u, null, !1) ? (Hi(e), l.paired || t || ba(e, n.onEnter)) : ol(e.child, !1) : Hi(e);
    } else if ((e.subtreeFlags & 33554432) !== 0)
      for (e = e.child; e !== null; )
        ir(e, t), e = e.sibling;
    else Hi(e);
  }
  function cr(e) {
    if (Rt !== null && Rt.size !== 0) {
      var t = Rt;
      if ((e.subtreeFlags & 18874368) !== 0)
        for (e = e.child; e !== null; ) {
          if (e.tag !== 22 || e.memoizedState === null) {
            if (e.tag === 30 && (e.flags & 18874368) !== 0) {
              var l = e.memoizedProps, n = l.name;
              if (n != null && n !== "auto") {
                var a = t.get(n);
                if (a !== void 0) {
                  var u = pl(
                    l.default,
                    l.share
                  );
                  if (u !== "none" && (sa(
                    e,
                    n,
                    u,
                    null,
                    !1
                  ) ? (u = e.stateNode, a.paired = u, u.paired = a, ba(e, l.onShare)) : ol(e.child, !1)), t.delete(n), t.size === 0) break;
                }
              }
            }
            cr(e);
          }
          e = e.sibling;
        }
    }
  }
  function or(e) {
    if (e.tag === 30) {
      var t = e.memoizedProps, l = bl(t, e.stateNode), n = Rt !== null ? Rt.get(l) : void 0, a = pl(
        t.default,
        n !== void 0 ? t.share : t.exit
      );
      a !== "none" && (sa(e, l, a, null, !1) ? n !== void 0 ? (a = e.stateNode, n.paired = a, a.paired = n, Rt.delete(l), ba(e, t.onShare)) : ba(e, t.onExit) : ol(e.child, !1)), Rt !== null && cr(e);
    } else if ((e.subtreeFlags & 33554432) !== 0)
      for (e = e.child; e !== null; )
        or(e), e = e.sibling;
    else
      Rt !== null && cr(e);
  }
  function _m(e) {
    for (e = e.child; e !== null; ) {
      if (e.tag === 30) {
        var t = e.memoizedProps, l = bl(t, e.stateNode);
        t = pl(t.default, t.update), e.flags &= -5, t !== "none" && sa(
          e,
          l,
          t,
          e.memoizedState = [],
          !1
        );
      } else
        (e.subtreeFlags & 33554432) !== 0 && _m(e);
      e = e.sibling;
    }
  }
  function rr(e) {
    if ((e.subtreeFlags & 18874368) !== 0)
      for (e = e.child; e !== null; ) {
        if (e.tag !== 22 || e.memoizedState === null) {
          if (e.tag === 30 && (e.flags & 18874368) !== 0) {
            var t = e.stateNode;
            t.paired !== null && (t.paired = null, ol(e.child, !1));
          }
          rr(e);
        }
        e = e.sibling;
      }
  }
  function ki(e) {
    if (e.tag === 30)
      e.stateNode.paired = null, ol(e.child, !1), rr(e);
    else if ((e.subtreeFlags & 33554432) !== 0)
      for (e = e.child; e !== null; )
        ki(e), e = e.sibling;
    else rr(e);
  }
  function zm(e) {
    for (e = e.child; e !== null; )
      e.tag === 30 ? ol(e.child, !1) : (e.subtreeFlags & 33554432) !== 0 && zm(e), e = e.sibling;
  }
  function sr(e, t, l, n, a, u, o) {
    for (var s = !1; t !== null; ) {
      if (t.tag === 5) {
        var h = t.stateNode;
        if (u !== null && Et < u.length) {
          var x = u[Et], N = Gr(h);
          (x.view || N.view) && (s = !0);
          var D;
          if (D = (e.flags & 4) === 0)
            if (N.clip) D = !0;
            else {
              D = x.rect;
              var S = N.rect;
              D = D.y !== S.y || D.x !== S.x || D.height !== S.height || D.width !== S.width;
            }
          D && (e.flags |= 4), N.abs ? N = !x.abs : (x = x.rect, N = N.rect, N = x.height !== N.height || x.width !== N.width), N && (e.flags |= 32);
        } else e.flags |= 32;
        (e.flags & 4) !== 0 && xh(
          h,
          Et === 0 ? l : l + "_" + Et,
          a
        ), s && (e.flags & 4) !== 0 || (cl === null && (cl = []), cl.push(
          h,
          Et === 0 ? n : n + "_" + Et,
          t.memoizedProps
        )), Et++;
      } else (t.tag !== 22 || t.memoizedState === null) && (t.tag === 30 && o ? e.flags |= t.flags & 32 : sr(
        e,
        t.child,
        l,
        n,
        a,
        u,
        o
      ) && (s = !0));
      t = t.sibling;
    }
    return s;
  }
  function Cm(e, t) {
    for (e = e.child; e !== null; ) {
      if (e.tag === 30) {
        var l = e.memoizedProps, n = e.stateNode, a = bl(l, n), u = pl(l.default, l.update), o;
        o = e.memoizedState, e.memoizedState = null, n = e;
        var s = e.child;
        Et = 0, a = sr(
          n,
          s,
          a,
          a,
          u,
          o,
          !1
        ), (e.flags & 4) !== 0 && a && ba(e, l.onUpdate);
      } else
        (e.subtreeFlags & 33554432) !== 0 && Cm(e);
      e = e.sibling;
    }
  }
  var lt = !1, Ce = !1, rl = !1, fr = !1, Am = typeof WeakSet == "function" ? WeakSet : Set, nt = null, sl = !1, mu = !1, Bi = !1, dr = !1;
  function o0(e, t, l) {
    if (e = e.containerInfo, kr = Na, e = Rf(e), Fc(e)) {
      if ("selectionStart" in e)
        var n = {
          start: e.selectionStart,
          end: e.selectionEnd
        };
      else
        e: {
          n = (n = e.ownerDocument) && n.defaultView || window;
          var a = n.getSelection && n.getSelection();
          if (a && a.rangeCount !== 0) {
            n = a.anchorNode;
            var u = a.anchorOffset, o = a.focusNode;
            a = a.focusOffset;
            try {
              n.nodeType, o.nodeType;
            } catch {
              n = null;
              break e;
            }
            var s = 0, h = -1, x = -1, N = 0, D = 0, S = e, A = null;
            t: for (; ; ) {
              for (var Z; S !== n || u !== 0 && S.nodeType !== 3 || (h = s + u), S !== o || a !== 0 && S.nodeType !== 3 || (x = s + a), S.nodeType === 3 && (s += S.nodeValue.length), (Z = S.firstChild) !== null; )
                A = S, S = Z;
              for (; ; ) {
                if (S === e) break t;
                if (A === n && ++N === u && (h = s), A === o && ++D === a && (x = s), (Z = S.nextSibling) !== null) break;
                S = A, A = S.parentNode;
              }
              S = Z;
            }
            n = h === -1 || x === -1 ? null : { start: h, end: x };
          } else n = null;
        }
      n = n || { start: 0, end: 0 };
    } else n = null;
    for (Br = { focusedElem: e, selectionRange: n }, Na = !1, l = (l & 335544064) === l, nt = t, t = l ? 9270 : 1024; nt !== null; ) {
      if (e = nt, l && (n = e.deletions, n !== null))
        for (u = 0; u < n.length; u++)
          l && or(n[u]);
      if (e.alternate === null && (e.flags & 2) !== 0)
        l && Em(e), Li(l);
      else {
        if (e.tag === 22) {
          if (n = e.alternate, e.memoizedState !== null) {
            n !== null && n.memoizedState === null && l && or(n), Li(l);
            continue;
          } else if (n !== null && n.memoizedState !== null) {
            l && Em(e), Li(l);
            continue;
          }
        }
        n = e.child, (e.subtreeFlags & t) !== 0 && n !== null ? (n.return = e, nt = n) : (l && _m(e), Li(l));
      }
    }
    Rt = null;
  }
  function Li(e) {
    for (; nt !== null; ) {
      var t = nt, l = e, n = t.alternate, a = t.flags;
      switch (t.tag) {
        case 0:
        case 11:
        case 15:
          break;
        case 1:
          if ((a & 1024) !== 0 && n !== null) {
            l = void 0, a = n.memoizedProps, n = n.memoizedState;
            var u = t.stateNode;
            try {
              var o = wn(
                t.type,
                a
              );
              l = u.getSnapshotBeforeUpdate(
                o,
                n
              ), u.__reactInternalSnapshotBeforeUpdate = l;
            } catch (s) {
              we(t, t.return, s);
            }
          }
          break;
        case 3:
          if ((a & 1024) !== 0) {
            if (n = t.stateNode.containerInfo, l = n.nodeType, l === 9)
              Qr(n);
            else if (l === 1)
              switch (n.nodeName) {
                case "HEAD":
                case "HTML":
                case "BODY":
                  Qr(n);
                  break;
                default:
                  n.textContent = "";
              }
          }
          break;
        case 5:
        case 26:
        case 27:
        case 6:
        case 4:
        case 17:
          break;
        case 30:
          l && n !== null && (l = bl(
            n.memoizedProps,
            n.stateNode
          ), a = t.memoizedProps, a = pl(a.default, a.update), a !== "none" && sa(
            n,
            l,
            a,
            n.memoizedState = [],
            !0
          ));
          break;
        default:
          if ((a & 1024) !== 0) throw Error(r(163));
      }
      if (n = t.sibling, n !== null) {
        n.return = t.return, nt = n;
        break;
      }
      nt = t.return;
    }
  }
  function Nm(e, t, l) {
    var n = l.flags;
    switch (l.tag) {
      case 0:
      case 11:
      case 15:
        fl(e, l), n & 4 && fu(5, l);
        break;
      case 1:
        if (fl(e, l), n & 4)
          if (e = l.stateNode, t === null)
            try {
              e.componentDidMount();
            } catch (o) {
              we(l, l.return, o);
            }
          else {
            var a = wn(
              l.type,
              t.memoizedProps
            );
            t = t.memoizedState;
            try {
              e.componentDidUpdate(
                a,
                t,
                e.__reactInternalSnapshotBeforeUpdate
              );
            } catch (o) {
              we(
                l,
                l.return,
                o
              );
            }
          }
        n & 64 && gm(l), n & 512 && il(l, l.return);
        break;
      case 3:
        if (fl(e, l), n & 64 && (e = l.updateQueue, e !== null)) {
          if (t = null, l.child !== null)
            switch (l.child.tag) {
              case 27:
              case 5:
                t = l.child.stateNode;
                break;
              case 1:
                t = l.child.stateNode;
            }
          try {
            ud(e, t);
          } catch (o) {
            we(l, l.return, o);
          }
        }
        break;
      case 27:
        t === null && n & 4 && Sm(l);
      case 26:
      case 5:
        fl(e, l), t === null && n & 4 && lr(l), n & 512 && il(l, l.return);
        break;
      case 12:
        fl(e, l);
        break;
      case 31:
        fl(e, l), n & 4 && Um(e, l);
        break;
      case 13:
        fl(e, l), n & 4 && Mm(e, l), n & 64 && (e = l.memoizedState, e !== null && (e = e.dehydrated, e !== null && (l = S0.bind(
          null,
          l
        ), tb(e, l))));
        break;
      case 22:
        if (n = l.memoizedState !== null || lt, !n) {
          var u = t !== null && t.memoizedState !== null || Ce;
          t = lt, a = Ce, lt = n, (Ce = u) && !a ? (n = 2, (l.subtreeFlags & 8772) !== 0 && (n |= 1), Wt(
            e,
            l,
            n
          )) : fl(e, l), lt = t, Ce = a;
        }
        break;
      case 30:
        fl(e, l), n & 512 && il(l, l.return);
        break;
      case 7:
        n & 512 && il(l, l.return);
      default:
        fl(e, l);
    }
  }
  function mr(e, t) {
    for (e = e.child; e !== null; )
      wm(e, t), e = e.sibling;
  }
  function wm(e, t) {
    switch (e.tag) {
      case 5:
      case 26:
        try {
          var l = e.stateNode;
          if (t) {
            var n = l.style;
            typeof n.setProperty == "function" ? n.setProperty("display", "none", "important") : n.display = "none";
          } else {
            var a = e.stateNode, u = e.memoizedProps.style, o = u != null && u.hasOwnProperty("display") ? u.display : null;
            a.style.display = o == null || typeof o == "boolean" ? "" : ("" + o).trim();
          }
        } catch (h) {
          we(e, e.return, h);
        }
        hr(e, t);
        break;
      case 6:
        try {
          e.stateNode.nodeValue = t ? "" : e.memoizedProps, Te = !0;
        } catch (h) {
          we(e, e.return, h);
        }
        break;
      case 18:
        try {
          var s = e.stateNode;
          t ? Eh(s, !0) : Eh(e.stateNode, !1);
        } catch (h) {
          we(e, e.return, h);
        }
        break;
      case 22:
      case 23:
        e.memoizedState === null && mr(e, t);
        break;
      default:
        mr(e, t);
    }
  }
  function hr(e, t) {
    if (e.subtreeFlags & 67108864)
      for (e = e.child; e !== null; ) {
        e: {
          var l = e, n = t;
          switch (l.tag) {
            case 4:
              wm(l, n);
              break e;
            case 22:
              l.memoizedState === null && hr(l, n);
              break e;
            default:
              hr(l, n);
          }
        }
        e = e.sibling;
      }
  }
  function Om(e) {
    var t = e.alternate;
    t !== null && (e.alternate = null, Om(t)), e.child = null, e.deletions = null, e.sibling = null, e.tag === 5 && (t = e.stateNode, t !== null && Xu(t)), e.stateNode = null, e.return = null, e.dependencies = null, e.memoizedProps = null, e.memoizedState = null, e.pendingProps = null, e.stateNode = null, e.updateQueue = null;
  }
  var Ye = null, xt = !1;
  function $t(e, t, l) {
    for (l = l.child; l !== null; )
      Rm(e, t, l), l = l.sibling;
  }
  function Rm(e, t, l) {
    if (Ct && typeof Ct.onCommitFiberUnmount == "function")
      try {
        Ct.onCommitFiberUnmount(Ha, l);
      } catch {
      }
    switch (l.tag) {
      case 26:
        Ce || st(l, t), $t(
          e,
          t,
          l
        ), l.memoizedState ? l.memoizedState.count-- : l.stateNode && !Ce && (l = l.stateNode, l.parentNode.removeChild(l));
        break;
      case 27:
        Ce || st(l, t), du(l);
        var n = Ye, a = xt;
        nn(l.type) && (Ye = l.stateNode, xt = !1), $t(
          e,
          t,
          l
        ), jh(
          l.stateNode,
          l.type,
          l.memoizedProps
        ), Ye = n, xt = a;
        break;
      case 5:
        Ce || st(l, t), du(l);
      case 6:
        if (l.tag === 6 && du(l), n = Ye, a = xt, Ye = null, $t(
          e,
          t,
          l
        ), Ye = n, xt = a, Ye !== null)
          if (xt)
            try {
              (Ye.nodeType === 9 ? Ye.body : Ye.nodeName === "HTML" ? Ye.ownerDocument.body : Ye).removeChild(l.stateNode), Te = !0;
            } catch (u) {
              we(
                l,
                t,
                u
              );
            }
          else
            try {
              Ye.removeChild(l.stateNode), Te = !0;
            } catch (u) {
              we(
                l,
                t,
                u
              );
            }
        break;
      case 18:
        Ye !== null && (xt ? (e = Ye, Sh(
          e.nodeType === 9 ? e.body : e.nodeName === "HTML" ? e.ownerDocument.body : e,
          l.stateNode
        ), wa(e)) : Sh(Ye, l.stateNode));
        break;
      case 4:
        n = Ye, a = xt, Ye = l.stateNode.containerInfo, xt = !0, $t(
          e,
          t,
          l
        ), Ye = n, xt = a;
        break;
      case 0:
      case 11:
      case 14:
      case 15:
        $l(2, l, t), Ce || $l(4, l, t), $t(
          e,
          t,
          l
        );
        break;
      case 1:
        Ce || (st(l, t), n = l.stateNode, typeof n.componentWillUnmount == "function" && ym(
          l,
          t,
          n
        )), $t(
          e,
          t,
          l
        );
        break;
      case 21:
        $t(
          e,
          t,
          l
        );
        break;
      case 22:
        Ce = (n = Ce) || l.memoizedState !== null, $t(
          e,
          t,
          l
        ), Ce = n;
        break;
      case 30:
        st(l, t), $t(
          e,
          t,
          l
        );
        break;
      case 7:
        Ce || st(l, t), $t(
          e,
          t,
          l
        );
        break;
      default:
        $t(
          e,
          t,
          l
        );
    }
  }
  function Um(e, t) {
    if (t.memoizedState === null && (e = t.alternate, e !== null && (e = e.memoizedState, e !== null))) {
      e = e.dehydrated;
      try {
        wa(e);
      } catch (l) {
        we(t, t.return, l);
      }
    }
  }
  function Mm(e, t) {
    if (t.memoizedState === null && (e = t.alternate, e !== null && (e = e.memoizedState, e !== null && (e = e.dehydrated, e !== null))))
      try {
        wa(e);
      } catch (l) {
        we(t, t.return, l);
      }
  }
  function r0(e) {
    switch (e.tag) {
      case 31:
      case 13:
      case 19:
        var t = e.stateNode;
        return t === null && (t = e.stateNode = new Am()), t;
      case 22:
        return e = e.stateNode, t = e._retryCache, t === null && (t = e._retryCache = new Am()), t;
      default:
        throw Error(r(435, e.tag));
    }
  }
  function Yi(e, t) {
    var l = r0(e);
    t.forEach(function(n) {
      if (!l.has(n)) {
        l.add(n);
        var a = E0.bind(null, e, n);
        n.then(a, a);
      }
    });
  }
  function yt(e, t, l) {
    var n = t.deletions;
    if (n !== null)
      for (var a = 0; a < n.length; a++) {
        var u = n[a], o = e, s = t, h = s;
        e: for (; h !== null; ) {
          switch (h.tag) {
            case 27:
              if (nn(h.type)) {
                Ye = h.stateNode, xt = !1;
                break e;
              }
              break;
            case 5:
              Ye = h.stateNode, xt = !1;
              break e;
            case 3:
            case 4:
              Ye = h.stateNode.containerInfo, xt = !0;
              break e;
          }
          h = h.return;
        }
        if (Ye === null) throw Error(r(160));
        Rm(o, s, u), Ye = null, xt = !1, o = u.alternate, o !== null && (o.return = null), u.return = null;
      }
    if (t.subtreeFlags & 13886)
      for (t = t.child; t !== null; )
        Dm(t, e, l), t = t.sibling;
  }
  var Ft = null;
  function Dm(e, t, l) {
    var n = e.alternate, a = e.flags;
    switch (e.tag) {
      case 0:
      case 11:
      case 14:
      case 15:
        if (a & 4 && (n = e.updateQueue, n = n !== null ? n.events : null, n !== null))
          for (var u = 0; u < n.length; u++) {
            var o = n[u];
            o.ref.impl = o.nextImpl;
          }
        yt(t, e, l), bt(e), a & 4 && ($l(3, e, e.return), fu(3, e), $l(5, e, e.return));
        break;
      case 1:
        yt(t, e, l), bt(e), a & 512 && (Ce || n === null || st(n, n.return)), a & 64 && lt && (e = e.updateQueue, e !== null && (t = e.callbacks, t !== null && (l = e.shared.hiddenCallbacks, e.shared.hiddenCallbacks = l === null ? t : l.concat(t))));
        break;
      case 26:
        if (u = Ft, yt(t, e, l), bt(e), a & 512 && (Ce || n === null || st(n, n.return)), a & 4)
          if (a = n !== null ? n.memoizedState : null, l = e.memoizedState, n === null)
            if (l === null)
              if (e.stateNode === null)
                if (lt)
                  e.stateNode = yh(
                    e.type,
                    e.memoizedProps,
                    t.containerInfo,
                    e
                  );
                else {
                  e: {
                    t = e.type, l = e.memoizedProps, a = u.ownerDocument || u;
                    t: switch (t) {
                      case "title":
                        n = a.getElementsByTagName("title")[0], (!n || n[La] || n[it] || n.namespaceURI === "http://www.w3.org/2000/svg" || n.hasAttribute("itemprop")) && (n = a.createElement(t), a.head.insertBefore(
                          n,
                          a.querySelector("head > title")
                        )), ft(n, t, l), n[it] = e, et(n), t = n;
                        break e;
                      case "link":
                        if (u = qh(
                          "link",
                          "href",
                          a
                        ).get(t + (l.href || ""))) {
                          for (o = 0; o < u.length; o++)
                            if (n = u[o], n.getAttribute("href") === (l.href == null || l.href === "" ? null : l.href) && n.getAttribute("rel") === (l.rel == null ? null : l.rel) && n.getAttribute("title") === (l.title == null ? null : l.title) && n.getAttribute("crossorigin") === (l.crossOrigin == null ? null : l.crossOrigin)) {
                              u.splice(o, 1);
                              break t;
                            }
                        }
                        n = a.createElement(t), ft(n, t, l), a.head.appendChild(n);
                        break;
                      case "meta":
                        if (u = qh(
                          "meta",
                          "content",
                          a
                        ).get(t + (l.content || ""))) {
                          for (o = 0; o < u.length; o++)
                            if (n = u[o], n.getAttribute("content") === (l.content == null ? null : "" + l.content) && n.getAttribute("name") === (l.name == null ? null : l.name) && n.getAttribute("property") === (l.property == null ? null : l.property) && n.getAttribute("http-equiv") === (l.httpEquiv == null ? null : l.httpEquiv) && n.getAttribute("charset") === (l.charSet == null ? null : l.charSet)) {
                              u.splice(o, 1);
                              break t;
                            }
                        }
                        n = a.createElement(t), ft(n, t, l), a.head.appendChild(n);
                        break;
                      default:
                        throw Error(r(468, t));
                    }
                    n[it] = e, et(n), t = n;
                  }
                  e.stateNode = t;
                }
              else
                lt || Wr(u, e.type, e.stateNode);
            else
              e.stateNode = Yh(
                u,
                l,
                e.memoizedProps
              );
          else
            a !== l ? (a === null ? (t = n.stateNode, t === null || Ce || t.parentNode.removeChild(t)) : a.count--, l === null ? lt || Wr(u, e.type, e.stateNode) : Yh(u, l, e.memoizedProps)) : l === null && e.stateNode !== null && nr(
              e,
              e.memoizedProps,
              n.memoizedProps
            );
        break;
      case 27:
        yt(t, e, l), bt(e), a & 512 && (Ce || n === null || st(n, n.return)), n !== null && a & 4 && nr(
          e,
          e.memoizedProps,
          n.memoizedProps
        );
        break;
      case 5:
        if (u = rl, rl = !1, yt(t, e, l), rl = u, bt(e), a & 512 && (Ce || n === null || st(n, n.return)), e.flags & 32) {
          t = e.stateNode;
          try {
            Zn(t, ""), Te = !0;
          } catch (N) {
            we(e, e.return, N);
          }
        }
        a & 4 && e.stateNode != null && (t = e.memoizedProps, nr(
          e,
          t,
          n !== null ? n.memoizedProps : t
        )), a & 1024 && (fr = !0);
        break;
      case 6:
        if (yt(t, e, l), bt(e), a & 4) {
          if (e.stateNode === null)
            throw Error(r(162));
          t = e.memoizedProps, l = e.stateNode;
          try {
            l.nodeValue = t, Te = !0;
          } catch (N) {
            we(e, e.return, N);
          }
        }
        break;
      case 3:
        if (Te = !1, tc = null, u = Ft, Ft = xu(t.containerInfo), yt(t, e, l), Ft = u, bt(e), a & 4 && n !== null && n.memoizedState.isDehydrated)
          try {
            wa(t.containerInfo);
          } catch (N) {
            we(e, e.return, N);
          }
        fr && (fr = !1, jm(e)), Te = !1;
        break;
      case 4:
        a = rl, rl = lt, n = ef(), u = Ft, Ft = xu(
          e.stateNode.containerInfo
        ), yt(t, e, l), bt(e), Ft = u, Te && mu && (Bi = !0), Te = n, rl = a;
        break;
      case 12:
        yt(t, e, l), bt(e);
        break;
      case 31:
        yt(t, e, l), bt(e), a & 4 && (t = e.updateQueue, t !== null && (e.updateQueue = null, Yi(e, t)));
        break;
      case 13:
        yt(t, e, l), bt(e), e.child.flags & 8192 && e.memoizedState !== null != (n !== null && n.memoizedState !== null) && (Vi = zt()), a & 4 && (t = e.updateQueue, t !== null && (e.updateQueue = null, Yi(e, t)));
        break;
      case 22:
        u = e.memoizedState !== null, o = n !== null && n.memoizedState !== null;
        var s = lt, h = Ce, x = rl;
        lt = s || u, rl = x || u, Ce = h || o, yt(t, e, l), Ce = h, rl = x, lt = s, bt(e), a & 8192 && (t = e.stateNode, t._visibility = u ? t._visibility & -2 : t._visibility | 1, !u || n === null || o || lt || Ce || (t = o || Ce, l = lt, n = Ce, lt = u || lt, Ce = t, Fl(e, 2), lt = l, Ce = n), !u && rl || mr(e, u)), a & 4 && (t = e.updateQueue, t !== null && (l = t.retryQueue, l !== null && (t.retryQueue = null, Yi(e, l))));
        break;
      case 19:
        yt(t, e, l), bt(e), a & 4 && (t = e.updateQueue, t !== null && (e.updateQueue = null, Yi(e, t)));
        break;
      case 30:
        a & 512 && (Ce || n === null || st(n, n.return)), a = ef(), u = mu, o = (l & 335544064) === l, s = e.memoizedProps, mu = o && pl(
          s.default,
          s.update
        ) !== "none", yt(t, e, l), bt(e), o && n !== null && Te && (e.flags |= 4), mu = u, Te = a;
        break;
      case 21:
        break;
      case 7:
        a & 512 && (Ce || n === null || st(n, n.return)), n && n.stateNode !== null && (n.stateNode._fragmentFiber = e);
      default:
        yt(t, e, l), bt(e);
    }
  }
  function bt(e) {
    var t = e.flags;
    if (t & 2) {
      try {
        for (var l, n = e.return; n !== null; ) {
          if (pm(n)) {
            l = n;
            break;
          }
          n = n.return;
        }
        n = null;
        for (var a = e.return; a !== null; ) {
          if (tr(a)) {
            var u = a.stateNode;
            n === null ? n = [u] : n.push(u);
          }
          if (er(a)) break;
          a = a.return;
        }
        var o = n;
        if (l == null) throw Error(r(160));
        switch (l.tag) {
          case 27:
            var s = l.stateNode, h = ar(e);
            Di(
              e,
              h,
              s,
              o
            );
            break;
          case 5:
            var x = l.stateNode;
            l.flags & 32 && (Zn(x, ""), l.flags &= -33);
            var N = ar(e);
            Di(
              e,
              N,
              x,
              o
            );
            break;
          case 3:
          case 4:
            var D = l.stateNode.containerInfo, S = ar(e);
            ur(
              e,
              S,
              D,
              o
            );
            break;
          default:
            throw Error(r(161));
        }
      } catch (A) {
        we(e, e.return, A);
      }
      e.flags &= -3;
    }
    t & 4096 && (e.flags &= -4097);
  }
  function jm(e) {
    if (e.subtreeFlags & 1024)
      for (e = e.child; e !== null; ) {
        var t = e;
        jm(t), t.tag === 5 && t.flags & 1024 && (t = t.stateNode, Na = !0, t.reset(), Na = !1), e = e.sibling;
      }
  }
  function fa(e, t) {
    if (t.subtreeFlags & 9270)
      for (t = t.child; t !== null; )
        Hm(t, e), t = t.sibling;
    else Cm(t);
  }
  function Hm(e, t) {
    var l = e.alternate;
    if (l === null) ir(e, !1);
    else
      switch (e.tag) {
        case 3:
          if (dr = sl = !1, xm(), fa(t, e), !sl && !Bi) {
            if (e = cl, e !== null)
              for (var n = 0; n < e.length; n += 3) {
                l = e[n];
                var a = e[n + 1];
                Th(l, e[n + 2]), l = l.ownerDocument.documentElement, l !== null && l.animate(
                  { opacity: [0, 0], pointerEvents: ["none", "none"] },
                  {
                    duration: 0,
                    fill: "forwards",
                    pseudoElement: "::view-transition-group(" + a + ")"
                  }
                );
              }
            e = t.containerInfo, e = e.nodeType === 9 ? e.documentElement : e.ownerDocument.documentElement, e !== null && e.style.viewTransitionName === "" && (e.style.viewTransitionName = "none", e.animate(
              { opacity: [0, 0], pointerEvents: ["none", "none"] },
              {
                duration: 0,
                fill: "forwards",
                pseudoElement: "::view-transition-group(root)"
              }
            ), e.animate(
              { width: [0, 0], height: [0, 0] },
              {
                duration: 0,
                fill: "forwards",
                pseudoElement: "::view-transition"
              }
            )), dr = !0;
          }
          cl = null;
          break;
        case 5:
          fa(t, e);
          break;
        case 4:
          n = sl, sl = !1, fa(t, e), sl && (Bi = !0), sl = n;
          break;
        case 22:
          e.memoizedState === null && (l.memoizedState !== null ? ir(e, !1) : fa(t, e));
          break;
        case 30:
          n = sl, a = xm(), sl = !1, fa(t, e), sl && (e.flags |= 4);
          var u = e.memoizedProps, o = e.stateNode;
          t = bl(u, o), o = bl(l.memoizedProps, o);
          var s = pl(u.default, u.update);
          s === "none" ? t = !1 : (u = l.memoizedState, l.memoizedState = null, l = e.child, Et = 0, t = sr(
            e,
            l,
            t,
            o,
            s,
            u,
            !0
          ), Et !== (u === null ? 0 : u.length) && (e.flags |= 32)), (e.flags & 4) !== 0 && t ? (ba(
            e,
            e.memoizedProps.onUpdate
          ), cl = a) : a !== null && (a.push.apply(a, cl), cl = a), sl = (e.flags & 32) !== 0 ? !0 : n;
          break;
        default:
          fa(t, e);
      }
  }
  function fl(e, t) {
    if (t.subtreeFlags & 8772)
      for (t = t.child; t !== null; )
        Nm(e, t.alternate, t), t = t.sibling;
  }
  function Fl(e, t) {
    for (e = e.child; e !== null; ) {
      var l = e, n = t;
      switch (l.tag) {
        case 0:
        case 11:
        case 14:
        case 15:
          $l(4, l, l.return), Fl(
            l,
            n
          );
          break;
        case 1:
          st(l, l.return);
          var a = l.stateNode;
          typeof a.componentWillUnmount == "function" && ym(
            l,
            l.return,
            a
          ), Fl(
            l,
            n
          );
          break;
        case 27:
          (n & 2) !== 0 && jh(
            l.stateNode,
            l.type,
            l.memoizedProps
          );
        case 5:
          st(l, l.return), l.tag !== 5 && l.tag !== 27 || du(l), Fl(
            l,
            n
          );
          break;
        case 6:
          du(l);
          break;
        case 26:
          st(l, l.return), a = l.stateNode, l.memoizedState !== null || a === null || Ce || a.parentNode.removeChild(a), Fl(
            l,
            n
          );
          break;
        case 22:
          l.memoizedState === null && Fl(
            l,
            n
          );
          break;
        case 30:
          st(l, l.return), Fl(
            l,
            n
          );
          break;
        case 7:
          st(l, l.return);
        default:
          Fl(
            l,
            n
          );
      }
      e = e.sibling;
    }
  }
  function Wt(e, t, l) {
    for (l = (t.subtreeFlags & 8772) !== 0 ? l : l & -2, t = t.child; t !== null; ) {
      var n = t.alternate, a = e, u = t, o = u.flags, s = (l & 1) !== 0;
      switch (u.tag) {
        case 0:
        case 11:
        case 15:
          Wt(
            a,
            u,
            l
          ), fu(4, u);
          break;
        case 1:
          if (Wt(
            a,
            u,
            l
          ), n = u, a = n.stateNode, typeof a.componentDidMount == "function")
            try {
              a.componentDidMount();
            } catch (N) {
              we(n, n.return, N);
            }
          if (n = u, a = n.updateQueue, a !== null) {
            var h = n.stateNode;
            try {
              var x = a.shared.hiddenCallbacks;
              if (x !== null)
                for (a.shared.hiddenCallbacks = null, a = 0; a < x.length; a++)
                  ad(x[a], h);
            } catch (N) {
              we(n, n.return, N);
            }
          }
          s && o & 64 && gm(u), il(u, u.return);
          break;
        case 27:
          (l & 2) !== 0 && Sm(u);
        case 5:
          u.tag !== 5 && u.tag !== 27 || bm(u), Wt(
            a,
            u,
            l
          ), s && n === null && o & 4 && lr(u), il(u, u.return);
          break;
        case 6:
          bm(u);
          break;
        case 26:
          h = u.stateNode, u.memoizedState !== null || h === null || lt || Wr(
            xu(h.ownerDocument),
            u.type,
            h
          ), Wt(
            a,
            u,
            l
          ), s && n === null && o & 4 && lr(u), il(u, u.return);
          break;
        case 12:
          Wt(
            a,
            u,
            l
          );
          break;
        case 31:
          Wt(
            a,
            u,
            l
          ), s && o & 4 && Um(a, u);
          break;
        case 13:
          Wt(
            a,
            u,
            l
          ), s && o & 4 && Mm(a, u);
          break;
        case 22:
          u.memoizedState === null && Wt(
            a,
            u,
            l
          ), il(u, u.return);
          break;
        case 30:
          Wt(
            a,
            u,
            l
          ), il(u, u.return);
          break;
        case 7:
          il(u, u.return);
        default:
          Wt(
            a,
            u,
            l
          );
      }
      t = t.sibling;
    }
  }
  function vr(e, t) {
    var l = null;
    e !== null && e.memoizedState !== null && e.memoizedState.cachePool !== null && (l = e.memoizedState.cachePool.pool), e = null, t.memoizedState !== null && t.memoizedState.cachePool !== null && (e = t.memoizedState.cachePool.pool), e !== l && (e != null && e.refCount++, l != null && Wa(l));
  }
  function gr(e, t) {
    e = null, t.alternate !== null && (e = t.alternate.memoizedState.cache), t = t.memoizedState.cache, t !== e && (t.refCount++, e != null && Wa(e));
  }
  function Xt(e, t, l, n) {
    var a = (l & 335544064) === l;
    if (t.subtreeFlags & (a ? 10262 : 10256))
      for (t = t.child; t !== null; )
        km(
          e,
          t,
          l,
          n
        ), t = t.sibling;
    else a && zm(t);
  }
  function km(e, t, l, n) {
    var a = (l & 335544064) === l;
    a && t.alternate === null && t.return !== null && t.return.alternate !== null && ki(t);
    var u = t.flags;
    switch (t.tag) {
      case 0:
      case 11:
      case 15:
        Xt(
          e,
          t,
          l,
          n
        ), u & 2048 && fu(9, t);
        break;
      case 1:
        Xt(
          e,
          t,
          l,
          n
        );
        break;
      case 3:
        Xt(
          e,
          t,
          l,
          n
        ), a && dr && (e = e.containerInfo, e = e.nodeType === 9 ? e.body : e.nodeName === "HTML" ? e.ownerDocument.body : e, e.style.viewTransitionName === "root" && (e.style.viewTransitionName = ""), e = e.ownerDocument.documentElement, e !== null && e.style.viewTransitionName === "none" && (e.style.viewTransitionName = "")), u & 2048 && (u = null, t.alternate !== null && (u = t.alternate.memoizedState.cache), t = t.memoizedState.cache, t !== u && (t.refCount++, u != null && Wa(u)));
        break;
      case 12:
        if (u & 2048) {
          Xt(
            e,
            t,
            l,
            n
          ), u = t.stateNode;
          try {
            var o = t.memoizedProps, s = o.id, h = o.onPostCommit;
            typeof h == "function" && h(
              s,
              t.alternate === null ? "mount" : "update",
              u.passiveEffectDuration,
              -0
            );
          } catch (x) {
            we(t, t.return, x);
          }
        } else
          Xt(
            e,
            t,
            l,
            n
          );
        break;
      case 31:
        Xt(
          e,
          t,
          l,
          n
        );
        break;
      case 13:
        Xt(
          e,
          t,
          l,
          n
        );
        break;
      case 23:
        break;
      case 22:
        o = t.stateNode, s = t.alternate, t.memoizedState !== null ? (a && s !== null && s.memoizedState === null && ki(s), o._visibility & 2 ? Xt(
          e,
          t,
          l,
          n
        ) : hu(
          e,
          t
        )) : (a && s !== null && s.memoizedState !== null && ki(t), o._visibility & 2 ? Xt(
          e,
          t,
          l,
          n
        ) : (o._visibility |= 2, da(
          e,
          t,
          l,
          n,
          (t.subtreeFlags & 10256) !== 0 || !1
        ))), u & 2048 && vr(s, t);
        break;
      case 24:
        Xt(
          e,
          t,
          l,
          n
        ), u & 2048 && gr(t.alternate, t);
        break;
      case 30:
        a && (u = t.alternate, u !== null && (ol(u.child, !0), ol(t.child, !0))), Xt(
          e,
          t,
          l,
          n
        );
        break;
      default:
        Xt(
          e,
          t,
          l,
          n
        );
    }
  }
  function da(e, t, l, n, a) {
    for (a = a && ((t.subtreeFlags & 10256) !== 0 || !1), t = t.child; t !== null; ) {
      var u = e, o = t, s = l, h = n, x = o.flags;
      switch (o.tag) {
        case 0:
        case 11:
        case 15:
          da(
            u,
            o,
            s,
            h,
            a
          ), fu(8, o);
          break;
        case 23:
          break;
        case 22:
          var N = o.stateNode;
          o.memoizedState !== null ? N._visibility & 2 ? da(
            u,
            o,
            s,
            h,
            a
          ) : hu(
            u,
            o
          ) : (N._visibility |= 2, da(
            u,
            o,
            s,
            h,
            a
          )), a && x & 2048 && vr(
            o.alternate,
            o
          );
          break;
        case 24:
          da(
            u,
            o,
            s,
            h,
            a
          ), a && x & 2048 && gr(o.alternate, o);
          break;
        default:
          da(
            u,
            o,
            s,
            h,
            a
          );
      }
      t = t.sibling;
    }
  }
  function hu(e, t) {
    if (t.subtreeFlags & 10256)
      for (t = t.child; t !== null; ) {
        var l = e, n = t, a = n.flags;
        switch (n.tag) {
          case 22:
            hu(l, n), a & 2048 && vr(
              n.alternate,
              n
            );
            break;
          case 24:
            hu(l, n), a & 2048 && gr(n.alternate, n);
            break;
          default:
            hu(l, n);
        }
        t = t.sibling;
      }
  }
  var On = 8192;
  function Rn(e, t, l) {
    if (e.subtreeFlags & On)
      for (e = e.child; e !== null; )
        Bm(
          e,
          t,
          l
        ), e = e.sibling;
  }
  function Bm(e, t, l) {
    switch (e.tag) {
      case 26:
        Rn(
          e,
          t,
          l
        ), e.flags & On && (e.memoizedState !== null ? vb(
          l,
          Ft,
          e.memoizedState,
          e.memoizedProps
        ) : (e = e.stateNode, (t & 335544128) === t && Qh(l, e)));
        break;
      case 5:
        Rn(
          e,
          t,
          l
        ), e.flags & On && (e = e.stateNode, (t & 335544128) === t && Qh(l, e));
        break;
      case 3:
      case 4:
        var n = Ft;
        Ft = xu(e.stateNode.containerInfo), Rn(
          e,
          t,
          l
        ), Ft = n;
        break;
      case 22:
        e.memoizedState === null && (n = e.alternate, n !== null && n.memoizedState !== null ? (n = On, On = 16777216, Rn(
          e,
          t,
          l
        ), On = n) : Rn(
          e,
          t,
          l
        ));
        break;
      case 30:
        if ((e.flags & On) !== 0 && (n = e.memoizedProps.name, n != null && n !== "auto")) {
          var a = e.stateNode;
          a.paired = null, Rt === null && (Rt = /* @__PURE__ */ new Map()), Rt.set(n, a);
        }
        Rn(
          e,
          t,
          l
        );
        break;
      default:
        Rn(
          e,
          t,
          l
        );
    }
  }
  function Lm(e) {
    var t = e.alternate;
    if (t !== null && (e = t.child, e !== null)) {
      t.child = null;
      do
        t = e.sibling, e.sibling = null, e = t;
      while (e !== null);
    }
  }
  function vu(e) {
    var t = e.deletions;
    if ((e.flags & 16) !== 0) {
      if (t !== null)
        for (var l = 0; l < t.length; l++) {
          var n = t[l];
          nt = n, qm(
            n,
            e
          );
        }
      Lm(e);
    }
    if (e.subtreeFlags & 10256)
      for (e = e.child; e !== null; )
        Ym(e), e = e.sibling;
  }
  function Ym(e) {
    switch (e.tag) {
      case 0:
      case 11:
      case 15:
        vu(e), e.flags & 2048 && $l(9, e, e.return);
        break;
      case 3:
        vu(e);
        break;
      case 12:
        vu(e);
        break;
      case 22:
        var t = e.stateNode;
        e.memoizedState !== null && t._visibility & 2 && (e.return === null || e.return.tag !== 13) ? (t._visibility &= -3, qi(e)) : vu(e);
        break;
      default:
        vu(e);
    }
  }
  function qi(e) {
    var t = e.deletions;
    if ((e.flags & 16) !== 0) {
      if (t !== null)
        for (var l = 0; l < t.length; l++) {
          var n = t[l];
          nt = n, qm(
            n,
            e
          );
        }
      Lm(e);
    }
    for (e = e.child; e !== null; ) {
      switch (t = e, t.tag) {
        case 0:
        case 11:
        case 15:
          $l(8, t, t.return), qi(t);
          break;
        case 22:
          l = t.stateNode, l._visibility & 2 && (l._visibility &= -3, qi(t));
          break;
        default:
          qi(t);
      }
      e = e.sibling;
    }
  }
  function qm(e, t) {
    for (; nt !== null; ) {
      var l = nt;
      switch (l.tag) {
        case 0:
        case 11:
        case 15:
          $l(8, l, t);
          break;
        case 23:
        case 22:
          if (l.memoizedState !== null && l.memoizedState.cachePool !== null) {
            var n = l.memoizedState.cachePool.pool;
            n != null && n.refCount++;
          }
          break;
        case 24:
          Wa(l.memoizedState.cache);
      }
      if (n = l.child, n !== null) n.return = l, nt = n;
      else
        e: for (l = e; nt !== null; ) {
          n = nt;
          var a = n.sibling, u = n.return;
          if (Om(n), n === l) {
            nt = null;
            break e;
          }
          if (a !== null) {
            a.return = u, nt = a;
            break e;
          }
          nt = u;
        }
    }
  }
  var s0 = {
    getCacheForType: function(e) {
      var t = ct(Ke), l = t.data.get(e);
      return l === void 0 && (l = e(), t.data.set(e, l)), l;
    },
    cacheSignal: function() {
      return ct(Ke).controller.signal;
    }
  }, f0 = typeof WeakMap == "function" ? WeakMap : Map, _e = 0, Me = null, ye = null, pe = 0, Ne = 0, Ut = null, Wl = !1, ma = !1, yr = !1, Nl = 0, Qe = 0, Pl = 0, Un = 0, Gi = 0, Mt = 0, ha = 0, gu = null, Tt = null, br = !1, Vi = 0, Gm = 0, Xi = 1 / 0, Qi = null, en = null, Ve = 0, Pt = null, Mn = null, dl = 0, pr = 0, Sr = null, Vm = null, va = null, ga = null, ya = null, yu = 0, Zi = null;
  function Dt() {
    return (_e & 2) !== 0 && pe !== 0 ? pe & -pe : J.T !== null ? Or() : Qs();
  }
  function Xm() {
    if (Mt === 0)
      if ((pe & 536870912) === 0 || he) {
        var e = Yu;
        Yu <<= 1, (Yu & 3932160) === 0 && (Yu = 262144), Mt = e;
      } else Mt = 536870912;
    return e = ot.current, e !== null && (e.flags |= 32), Mt;
  }
  function ba(e, t) {
    if (t != null) {
      var l = e.stateNode, n = l.ref;
      n === null && (n = l.ref = _h(
        bl(e.memoizedProps, l)
      )), ga === null && (ga = []), ga.push(t.bind(null, n));
    }
  }
  function _t(e, t, l) {
    (e === Me && (Ne === 2 || Ne === 9) || e.cancelPendingCommit !== null) && (pa(e, 0), tn(
      e,
      pe,
      Mt,
      !1
    )), Ba(e, l), ((_e & 2) === 0 || e !== Me) && (e === Me && ((_e & 2) === 0 && (Un |= l), Qe === 4 && tn(
      e,
      pe,
      Mt,
      !1
    )), ml(e));
  }
  function Qm(e, t, l) {
    if ((_e & 6) !== 0) throw Error(r(327));
    var n = !l && (t & 127) === 0 && (t & e.expiredLanes) === 0 || ka(e, t), a = n ? h0(e, t) : xr(e, t, !0), u = n;
    do {
      if (a === 0) {
        ma && !n && tn(e, t, 0, !1);
        break;
      } else {
        if (l = e.current.alternate, u && !d0(l)) {
          a = xr(e, t, !1), u = !1;
          continue;
        }
        if (a === 2) {
          if (u = t, e.errorRecoveryDisabledLanes & u)
            var o = 0;
          else
            o = e.pendingLanes & -536870913, o = o !== 0 ? o : o & 536870912 ? 536870912 : 0;
          if (o !== 0) {
            t = o;
            e: {
              var s = e;
              a = gu;
              var h = s.current.memoizedState.isDehydrated;
              if (h && (pa(s, o).flags |= 256), o = xr(
                s,
                o,
                !1
              ), o !== 2 && o !== 6) {
                if (yr && !h) {
                  s.errorRecoveryDisabledLanes |= u, Un |= u, a = 4;
                  break e;
                }
                u = Tt, Tt = a, u !== null && (Tt === null ? Tt = u : Tt.push.apply(
                  Tt,
                  u
                ));
              }
              a = o;
            }
            if (u = !1, a !== 2) continue;
          }
        }
        if (a === 1) {
          pa(e, 0), tn(e, t, 0, !0);
          break;
        }
        e: {
          switch (n = e, u = a, u) {
            case 0:
            case 1:
              throw Error(r(345));
            case 4:
              if ((t & 4194048) !== t && (t & 62914560) !== t)
                break;
            case 6:
              tn(
                n,
                t,
                Mt,
                !Wl
              );
              break e;
            case 2:
              Tt = null;
              break;
            case 3:
            case 5:
              break;
            default:
              throw Error(r(329));
          }
          if ((t & 62914560) === t && (a = Vi + 300 - zt(), 10 < a)) {
            if (tn(
              n,
              t,
              Mt,
              !Wl
            ), Gu(n, 0, !0) !== 0) break e;
            dl = t, n.timeoutHandle = qr(
              Zm.bind(
                null,
                n,
                l,
                Tt,
                Qi,
                br,
                t,
                Mt,
                Un,
                ha,
                Wl,
                u,
                "Throttled",
                -0,
                0
              ),
              a
            );
            break e;
          }
          Zm(
            n,
            l,
            Tt,
            Qi,
            br,
            t,
            Mt,
            Un,
            ha,
            Wl,
            u,
            null,
            -0,
            0
          );
        }
      }
      break;
    } while (!0);
    ml(e);
  }
  function Zm(e, t, l, n, a, u, o, s, h, x, N, D, S, A) {
    e.timeoutHandle = -1;
    var Z = t.subtreeFlags, te = (u & 335544064) === u;
    if (D = null, (te || Z & 8192 || (Z & 16785408) === 16785408) && (D = {
      stylesheets: null,
      count: 0,
      imgCount: 0,
      imgBytes: 0,
      suspenseyImages: [],
      waitingForImages: !0,
      waitingForViewTransition: !1,
      unsuspend: nl
    }, Rt = null, Bm(
      t,
      u,
      D
    ), te && (Z = D, te = e.containerInfo, te = (te.nodeType === 9 ? te : te.ownerDocument).__reactViewTransition, te != null && (Z.count++, Z.waitingForViewTransition = !0, Z = zu.bind(Z), te.finished.then(Z, Z))), Z = (u & 62914560) === u ? Vi - zt() : (u & 4194048) === u ? Gm - zt() : 0, Z = gb(
      D,
      Z
    ), Z !== null)) {
      dl = u, e.cancelPendingCommit = Z(
        eh.bind(
          null,
          e,
          t,
          u,
          l,
          n,
          a,
          o,
          s,
          h,
          x,
          N,
          D,
          null,
          S,
          A
        )
      ), tn(e, u, o, !x);
      return;
    }
    eh(
      e,
      t,
      u,
      l,
      n,
      a,
      o,
      s,
      h,
      x,
      N,
      D
    );
  }
  function d0(e) {
    for (var t = e; ; ) {
      var l = t.tag;
      if ((l === 0 || l === 11 || l === 15) && t.flags & 16384 && (l = t.updateQueue, l !== null && (l = l.stores, l !== null)))
        for (var n = 0; n < l.length; n++) {
          var a = l[n], u = a.getSnapshot;
          a = a.value;
          try {
            if (!wt(u(), a)) return !1;
          } catch {
            return !1;
          }
        }
      if (l = t.child, t.subtreeFlags & 16384 && l !== null)
        l.return = t, t = l;
      else {
        if (t === e) break;
        for (; t.sibling === null; ) {
          if (t.return === null || t.return === e) return !0;
          t = t.return;
        }
        t.sibling.return = t.return, t = t.sibling;
      }
    }
    return !0;
  }
  function tn(e, t, l, n) {
    t = Ys(e, t), t &= ~Gi, t &= ~Un, e.suspendedLanes |= t, e.pingedLanes &= ~t, n && (e.warmLanes |= t), n = e.expirationTimes;
    for (var a = t; 0 < a; ) {
      var u = 31 - At(a), o = 1 << u;
      n[u] = -1, a &= ~o;
    }
    l !== 0 && Gs(e, l, t);
  }
  function Ki() {
    return (_e & 6) === 0 ? (bu(0), !1) : !0;
  }
  function Er() {
    if (ye !== null) {
      if (Ne === 0)
        var e = ye.return;
      else
        e = ye, xl = Sn = null, wo(e), ua = null, tu = 0, e = ye;
      for (; e !== null; )
        vm(e.alternate, e), e = e.return;
      ye = null;
    }
  }
  function pa(e, t) {
    var l = e.timeoutHandle;
    return l !== -1 && (e.timeoutHandle = -1, H0(l)), l = e.cancelPendingCommit, l !== null && (e.cancelPendingCommit = null, l()), dl = 0, Er(), Me = e, ye = l = Sl(e.current, null), pe = t, Ne = 0, Ut = null, Wl = !1, ma = ka(e, t), yr = !1, ha = Mt = Gi = Un = Pl = Qe = 0, Tt = gu = null, br = !1, Nl = Ys(e, t), ti(), l;
  }
  function Km(e, t) {
    de = null, J.H = Ci, t === aa || t === di ? (t = ed(), Ne = 3) : t === go ? (t = ed(), Ne = 4) : Ne = t === Xo ? 8 : t !== null && typeof t == "object" && typeof t.then == "function" ? 6 : 1, Ut = t, ye === null && (Qe = 1, Ai(
      e,
      Yt(t, e.current)
    ));
  }
  function Jm() {
    var e = ot.current;
    return e === null ? !0 : (pe & 4194048) === pe ? ht === null : (pe & 62914560) === pe || (pe & 536870912) !== 0 ? e === ht : !1;
  }
  function Im() {
    var e = J.H;
    return J.H = Ci, e === null ? Ci : e;
  }
  function $m() {
    var e = J.A;
    return J.A = s0, e;
  }
  function Ji() {
    Qe = 4, Wl || (pe & 4194048) !== pe && ot.current !== null || (ma = !0), (Pl & 134217727) === 0 && (Un & 134217727) === 0 || Me === null || tn(
      Me,
      pe,
      Mt,
      !1
    );
  }
  function xr(e, t, l) {
    var n = _e;
    _e |= 2;
    var a = Im(), u = $m();
    (Me !== e || pe !== t) && (Qi = null, pa(e, t)), t = !1;
    var o = Qe;
    e: do
      try {
        if (Ne !== 0 && ye !== null) {
          var s = ye, h = Ut;
          switch (Ne) {
            case 8:
              Er(), o = 6;
              break e;
            case 3:
            case 2:
            case 9:
            case 6:
              ot.current === null && (t = !0);
              var x = Ne;
              if (Ne = 0, Ut = null, Sa(e, s, h, x), l && ma) {
                o = 0;
                break e;
              }
              break;
            default:
              x = Ne, Ne = 0, Ut = null, Sa(e, s, h, x);
          }
        }
        m0(), o = Qe;
        break;
      } catch (N) {
        Km(e, N);
      }
    while (!0);
    return t && e.shellSuspendCounter++, xl = Sn = null, _e = n, J.H = a, J.A = u, ye === null && (Me = null, pe = 0, ti()), o;
  }
  function m0() {
    for (; ye !== null; ) Fm(ye);
  }
  function h0(e, t) {
    var l = _e;
    _e |= 2;
    var n = Im(), a = $m();
    Me !== e || pe !== t ? (Qi = null, Xi = zt() + 500, pa(e, t)) : ma = ka(
      e,
      t
    );
    e: do
      try {
        if (Ne !== 0 && ye !== null) {
          t = ye;
          var u = Ut;
          t: switch (Ne) {
            case 1:
              Ne = 0, Ut = null, Sa(e, t, u, 1);
              break;
            case 2:
            case 9:
              if (Wf(u)) {
                Ne = 0, Ut = null, Wm(t);
                break;
              }
              t = function() {
                Ne !== 2 && Ne !== 9 || Me !== e || (Ne = 7), ml(e);
              }, u.then(t, t);
              break e;
            case 3:
              Ne = 7;
              break e;
            case 4:
              Ne = 5;
              break e;
            case 7:
              Wf(u) ? (Ne = 0, Ut = null, Wm(t)) : (Ne = 0, Ut = null, Sa(e, t, u, 7));
              break;
            case 5:
              var o = null;
              switch (ye.tag) {
                case 26:
                  o = ye.memoizedState;
                case 5:
                case 27:
                  var s = ye;
                  if (o ? Vh(o) : s.stateNode.complete) {
                    Ne = 0, Ut = null;
                    var h = s.sibling;
                    if (h !== null) ye = h;
                    else {
                      var x = s.return;
                      x !== null ? (ye = x, Ii(x)) : ye = null;
                    }
                    break t;
                  }
              }
              Ne = 0, Ut = null, Sa(e, t, u, 5);
              break;
            case 6:
              Ne = 0, Ut = null, Sa(e, t, u, 6);
              break;
            case 8:
              Er(), Qe = 6;
              break e;
            default:
              throw Error(r(462));
          }
        }
        v0();
        break;
      } catch (N) {
        Km(e, N);
      }
    while (!0);
    return xl = Sn = null, J.H = n, J.A = a, _e = l, ye !== null ? 0 : (Me = null, pe = 0, ti(), Qe);
  }
  function v0() {
    for (; ye !== null && !Ug(); )
      Fm(ye);
  }
  function Fm(e) {
    var t = mm(e.alternate, e, Nl);
    e.memoizedProps = e.pendingProps, t === null ? Ii(e) : ye = t;
  }
  function Wm(e) {
    var t = e, l = t.alternate;
    switch (t.tag) {
      case 15:
      case 0:
        t = im(
          l,
          t,
          t.pendingProps,
          t.type,
          void 0,
          pe
        );
        break;
      case 11:
        t = im(
          l,
          t,
          t.pendingProps,
          t.type.render,
          t.ref,
          pe
        );
        break;
      case 5:
        wo(t);
        var n = t;
        n === tt && (he ? (ci(n), n.tag === 5 && n.stateNode != null && (He = n.stateNode)) : (ci(n), he = !0));
      default:
        vm(l, t), t = ye = qf(t, Nl), t = mm(l, t, Nl);
    }
    e.memoizedProps = e.pendingProps, t === null ? Ii(e) : ye = t;
  }
  function Sa(e, t, l, n) {
    xl = Sn = null, wo(t), ua = null, tu = 0;
    var a = t.return;
    try {
      if (l0(
        e,
        a,
        t,
        l,
        pe
      )) {
        Qe = 1, Ai(
          e,
          Yt(l, e.current)
        ), ye = null;
        return;
      }
    } catch (u) {
      if (a !== null) throw ye = a, u;
      Qe = 1, Ai(
        e,
        Yt(l, e.current)
      ), ye = null;
      return;
    }
    t.flags & 32768 ? (he || n === 1 ? e = !0 : ma || (pe & 536870912) !== 0 ? e = !1 : (Wl = e = !0, (n === 2 || n === 9 || n === 3 || n === 6) && (n = ot.current, n !== null && n.tag === 13 && (n.flags |= 16384))), Pm(t, e)) : Ii(t);
  }
  function Ii(e) {
    var t = e;
    do {
      if ((t.flags & 32768) !== 0) {
        Pm(
          t,
          Wl
        );
        return;
      }
      e = t.return;
      var l = i0(
        t.alternate,
        t,
        Nl
      );
      if (l !== null) {
        ye = l;
        return;
      }
      if (t = t.sibling, t !== null) {
        ye = t;
        return;
      }
      ye = t = e;
    } while (t !== null);
    Qe === 0 && (Qe = 5);
  }
  function Pm(e, t) {
    do {
      var l = c0(e.alternate, e);
      if (l !== null) {
        l.flags &= 32767, ye = l;
        return;
      }
      if (l = e.return, l !== null && (l.flags |= 32768, l.subtreeFlags = 0, l.deletions = null), !t && (e = e.sibling, e !== null)) {
        ye = e;
        return;
      }
      ye = e = l;
    } while (e !== null);
    Qe = 6, ye = null;
  }
  function eh(e, t, l, n, a, u, o, s, h, x, N, D) {
    e.cancelPendingCommit = null;
    do
      $i();
    while (Ve !== 0);
    if ((_e & 6) !== 0) throw Error(r(327));
    if (t !== null) {
      if (t === e.current) throw Error(r(177));
      e === Me && (ye = Me = null, pe = 0), Mn = t, Pt = e, dl = l, Sr = a, Vm = n, g0(
        e,
        t,
        l,
        o,
        s,
        h,
        D
      );
    }
  }
  function g0(e, t, l, n, a, u, o) {
    var s = t.lanes | t.childLanes;
    if (pr = s, s |= lo, Gg(
      e,
      l,
      s,
      n,
      a,
      u
    ), ga = null, (l & 335544064) === l ? (ya = Xy(e), n = 10262) : (ya = null, n = 10256), (t.subtreeFlags & n) !== 0 || (t.flags & n) !== 0 ? (e.callbackNode = null, e.callbackPriority = 0, x0(Bu, function() {
      return Cr(), null;
    })) : (e.callbackNode = null, e.callbackPriority = 0), ji = !1, n = (t.flags & 13878) !== 0, (t.subtreeFlags & 13878) !== 0 || n) {
      n = J.T, J.T = null, a = ne.p, ne.p = 2, u = _e, _e |= 4;
      try {
        o0(e, t, l);
      } finally {
        _e = u, ne.p = a, J.T = n;
      }
    }
    Ve = 1, ji ? va = G0(
      o,
      e.containerInfo,
      ya,
      Tr,
      _r,
      b0,
      zr,
      Cr,
      y0
    ) : (Tr(), _r(), zr());
  }
  function y0(e) {
    if (Ve !== 0) {
      var t = Pt.onRecoverableError;
      t(e, { componentStack: null });
    }
  }
  function b0() {
    Ve === 3 && (Ve = 0, Hm(Mn, Pt), Ve = 4);
  }
  function Tr() {
    if (Ve === 1) {
      Ve = 0;
      var e = Pt, t = Mn, l = dl, n = (t.flags & 13878) !== 0;
      if ((t.subtreeFlags & 13878) !== 0 || n) {
        n = J.T, J.T = null;
        var a = ne.p;
        ne.p = 2;
        var u = _e;
        _e |= 4;
        try {
          mu = Bi = !1, Dm(t, e, l), l = Br;
          var o = Rf(e.containerInfo), s = l.focusedElem, h = l.selectionRange;
          if (o !== s && s && s.ownerDocument && Of(
            s.ownerDocument.documentElement,
            s
          )) {
            if (h !== null && Fc(s)) {
              var x = h.start, N = h.end;
              if (N === void 0 && (N = x), "selectionStart" in s)
                s.selectionStart = x, s.selectionEnd = Math.min(
                  N,
                  s.value.length
                );
              else {
                var D = s.ownerDocument || document, S = D && D.defaultView || window;
                if (S.getSelection) {
                  var A = S.getSelection(), Z = s.textContent.length, te = Math.min(h.start, Z), me = h.end === void 0 ? te : Math.min(h.end, Z);
                  !A.extend && te > me && (o = me, me = te, te = o);
                  var E = wf(
                    s,
                    te
                  ), y = wf(
                    s,
                    me
                  );
                  if (E && y && (A.rangeCount !== 1 || A.anchorNode !== E.node || A.anchorOffset !== E.offset || A.focusNode !== y.node || A.focusOffset !== y.offset)) {
                    var z = D.createRange();
                    z.setStart(E.node, E.offset), A.removeAllRanges(), te > me ? (A.addRange(z), A.extend(y.node, y.offset)) : (z.setEnd(y.node, y.offset), A.addRange(z));
                  }
                }
              }
            }
            for (D = [], A = s; A = A.parentNode; )
              A.nodeType === 1 && D.push({
                element: A,
                left: A.scrollLeft,
                top: A.scrollTop
              });
            for (typeof s.focus == "function" && s.focus(), s = 0; s < D.length; s++) {
              var M = D[s];
              M.element.scrollLeft = M.left, M.element.scrollTop = M.top;
            }
          }
          Na = !!kr, Br = kr = null;
        } finally {
          _e = u, ne.p = a, J.T = n;
        }
      }
      e.current = t, Ve = 2;
    }
  }
  function _r() {
    if (Ve === 2) {
      Ve = 0;
      var e = Pt, t = Mn, l = (t.flags & 8772) !== 0;
      if ((t.subtreeFlags & 8772) !== 0 || l) {
        l = J.T, J.T = null;
        var n = ne.p;
        ne.p = 2;
        var a = _e;
        _e |= 4;
        try {
          Nm(e, t.alternate, t);
        } finally {
          _e = a, ne.p = n, J.T = l;
        }
      }
      Ve = 3;
    }
  }
  function zr() {
    if (Ve === 4 || Ve === 3) {
      Ve = 0;
      var e = va;
      va = null, Mg();
      var t = Pt, l = Mn, n = dl, a = Vm, u = (n & 335544064) === n ? 10262 : 10256;
      if ((l.subtreeFlags & u) !== 0 || (l.flags & u) !== 0 ? Ve = 5 : (Ve = 0, Mn = Pt = null, th(t, t.pendingLanes)), u = t.pendingLanes, u === 0 && (en = null), Mc(n), l = l.stateNode, Ct && typeof Ct.onCommitFiberRoot == "function")
        try {
          Ct.onCommitFiberRoot(
            Ha,
            l,
            void 0,
            (l.current.flags & 128) === 128
          );
        } catch {
        }
      if (a !== null) {
        l = J.T, u = ne.p, ne.p = 2, J.T = null;
        try {
          for (var o = t.onRecoverableError, s = 0; s < a.length; s++) {
            var h = a[s];
            o(h.value, {
              componentStack: h.stack
            });
          }
        } finally {
          J.T = l, ne.p = u;
        }
      }
      if (a = ga, o = ya, ya = null, a !== null && (ga = null, o === null && (o = []), e !== null))
        for (h = 0; h < a.length; h++)
          l = (0, a[h])(
            o
          ), l !== void 0 && e.finished.finally(l);
      (dl & 3) !== 0 && $i(), ml(t), u = t.pendingLanes, (n & 261930) !== 0 && (u & 42) !== 0 ? t === Zi ? yu++ : (yu = 0, Zi = t) : (yu = 0, Zi = null), bu(0);
    }
  }
  function th(e, t) {
    (e.pooledCacheLanes &= t) === 0 && (t = e.pooledCache, t != null && (e.pooledCache = null, Wa(t)));
  }
  function $i() {
    return va !== null && (va.skipTransition(), va = null), Tr(), _r(), zr(), Cr();
  }
  function Cr() {
    if (Ve !== 5) return !1;
    var e = Pt, t = pr;
    pr = 0;
    var l = Mc(dl), n = J.T, a = ne.p;
    try {
      ne.p = 32 > l ? 32 : l, J.T = null, l = Sr, Sr = null;
      var u = Pt, o = dl;
      if (Ve = 0, Mn = Pt = null, dl = 0, (_e & 6) !== 0) throw Error(r(331));
      var s = _e;
      if (_e |= 4, Ym(u.current), km(
        u,
        u.current,
        o,
        l
      ), _e = s, bu(0, !1), Ct && typeof Ct.onPostCommitFiberRoot == "function")
        try {
          Ct.onPostCommitFiberRoot(Ha, u);
        } catch {
        }
      return !0;
    } finally {
      ne.p = a, J.T = n, th(e, t);
    }
  }
  function lh(e, t, l) {
    t = Yt(l, t), t = Vo(e.stateNode, t, 2), e = Zl(e, t, 2), e !== null && (Ba(e, 2), ml(e));
  }
  function we(e, t, l) {
    if (e.tag === 3)
      lh(e, e, l);
    else
      for (; t !== null; ) {
        if (t.tag === 3) {
          lh(
            t,
            e,
            l
          );
          break;
        } else if (t.tag === 1) {
          var n = t.stateNode;
          if (typeof t.type.getDerivedStateFromError == "function" || typeof n.componentDidCatch == "function" && (en === null || !en.has(n))) {
            e = Yt(l, e), l = Wd(2), n = Zl(t, l, 2), n !== null && (Pd(
              l,
              n,
              t,
              e
            ), Ba(n, 2), ml(n));
            break;
          }
        }
        t = t.return;
      }
  }
  function Ar(e, t, l) {
    var n = e.pingCache;
    if (n === null) {
      n = e.pingCache = new f0();
      var a = /* @__PURE__ */ new Set();
      n.set(t, a);
    } else
      a = n.get(t), a === void 0 && (a = /* @__PURE__ */ new Set(), n.set(t, a));
    a.has(l) || (yr = !0, a.add(l), e = p0.bind(null, e, t, l), t.then(e, e));
  }
  function p0(e, t, l) {
    var n = e.pingCache;
    n !== null && n.delete(t), e.pingedLanes |= e.suspendedLanes & l, e.warmLanes &= ~l, Me === e && (pe & l) === l && ((Qe === 4 || Qe === 3 && (pe & 62914560) === pe && 300 > zt() - Vi) && (_e & 2) === 0 ? pa(e, 0) : Gi |= l, ha === pe && (ha = 0)), ml(e);
  }
  function nh(e, t) {
    t === 0 && (t = qs()), e = yn(e, t), e !== null && (Ba(e, t), ml(e));
  }
  function S0(e) {
    var t = e.memoizedState, l = 0;
    t !== null && (l = t.retryLane), nh(e, l);
  }
  function E0(e, t) {
    var l = 0;
    switch (e.tag) {
      case 31:
      case 13:
        var n = e.stateNode, a = e.memoizedState;
        a !== null && (l = a.retryLane);
        break;
      case 19:
        n = e.stateNode;
        break;
      case 22:
        n = e.stateNode._retryCache;
        break;
      default:
        throw Error(r(314));
    }
    n !== null && n.delete(t), nh(e, l);
  }
  function x0(e, t) {
    return wc(e, t);
  }
  var Ea = null, xa = null, Nr = !1, Fi = !1, wr = !1, ln = 0;
  function ml(e) {
    e !== xa && e.next === null && (xa === null ? Ea = xa = e : xa = xa.next = e), Fi = !0, Nr || (Nr = !0, _0());
  }
  function bu(e, t) {
    if (!wr && Fi) {
      wr = !0;
      do
        for (var l = !1, n = Ea; n !== null; ) {
          if (e !== 0) {
            var a = n.pendingLanes;
            if (a === 0) var u = 0;
            else {
              var o = n.suspendedLanes, s = n.pingedLanes;
              u = (1 << 31 - At(42 | e) + 1) - 1, u &= a & ~(o & ~s), u = u & 201326741 ? u & 201326741 | 1 : u ? u | 2 : 0;
            }
            u !== 0 && (l = !0, ch(n, u));
          } else
            u = pe, u = Gu(
              n,
              n === Me ? u : 0,
              n.cancelPendingCommit !== null || n.timeoutHandle !== -1
            ), (u & 3) === 0 || ka(n, u) || (l = !0, ch(n, u));
          n = n.next;
        }
      while (l);
      wr = !1;
    }
  }
  function T0() {
    ah();
  }
  function ah() {
    Fi = Nr = !1;
    var e = 0;
    ln !== 0 && j0() && (e = ln);
    for (var t = zt(), l = null, n = Ea; n !== null; ) {
      var a = n.next, u = uh(n, t);
      u === 0 ? (n.next = null, l === null ? Ea = a : l.next = a, a === null && (xa = l)) : (l = n, (e !== 0 || (u & 3) !== 0) && (Fi = !0)), n = a;
    }
    Ve !== 0 && Ve !== 5 || bu(e), ln !== 0 && (ln = 0);
  }
  function uh(e, t) {
    for (var l = e.suspendedLanes, n = e.pingedLanes, a = e.expirationTimes, u = e.pendingLanes & -62914561; 0 < u; ) {
      var o = 31 - At(u), s = 1 << o, h = a[o];
      h === -1 ? ((s & l) === 0 || (s & n) !== 0) && (a[o] = qg(s, t)) : h <= t && (e.expiredLanes |= s), u &= ~s;
    }
    if (t = Me, l = pe, l = Gu(
      e,
      e === t ? l : 0,
      e.cancelPendingCommit !== null || e.timeoutHandle !== -1
    ), n = e.callbackNode, l === 0 || e === t && (Ne === 2 || Ne === 9) || e.cancelPendingCommit !== null)
      return n !== null && n !== null && Oc(n), e.callbackNode = null, e.callbackPriority = 0;
    if ((l & 3) === 0 || ka(e, l)) {
      if (t = l & -l, t === e.callbackPriority) return t;
      switch (n !== null && Oc(n), Mc(l)) {
        case 2:
        case 8:
          l = Bs;
          break;
        case 32:
          l = Bu;
          break;
        case 268435456:
          l = Ls;
          break;
        default:
          l = Bu;
      }
      return n = ih.bind(null, e), l = wc(l, n), e.callbackPriority = t, e.callbackNode = l, t;
    }
    return n !== null && n !== null && Oc(n), e.callbackPriority = 2, e.callbackNode = null, 2;
  }
  function ih(e, t) {
    if (Ve !== 0 && Ve !== 5)
      return e.callbackNode = null, e.callbackPriority = 0, null;
    var l = e.callbackNode;
    if ($i() && e.callbackNode !== l)
      return null;
    var n = pe;
    return n = Gu(
      e,
      e === Me ? n : 0,
      e.cancelPendingCommit !== null || e.timeoutHandle !== -1
    ), n === 0 ? null : (Qm(e, n, t), uh(e, zt()), e.callbackNode != null && e.callbackNode === l ? ih.bind(null, e) : null);
  }
  function ch(e, t) {
    if ($i()) return null;
    Qm(e, t, !0);
  }
  function _0() {
    k0(function() {
      (_e & 6) !== 0 ? wc(
        ks,
        T0
      ) : ah();
    });
  }
  function Or() {
    if (ln === 0) {
      var e = Tn;
      e === 0 && (e = Lu, Lu <<= 1, (Lu & 261888) === 0 && (Lu = 256)), ln = e;
    }
    return ln;
  }
  function oh(e) {
    return e == null || typeof e == "symbol" || typeof e == "boolean" ? null : typeof e == "function" ? e : Ku(e);
  }
  function z0(e, t, l, n, a) {
    if (t === "submit" && l && l.stateNode === a) {
      var u = oh(
        (a[pt] || null).action
      ), o = n.submitter;
      o && (t = (t = o[pt] || null) ? oh(t.formAction) : o.getAttribute("formAction"), t !== null && (u = t, o = null));
      var s = new Fu(
        "action",
        "action",
        null,
        n,
        a
      );
      e.push({
        event: s,
        listeners: [
          {
            instance: null,
            listener: function() {
              if (n.defaultPrevented) {
                if (ln !== 0) {
                  var h = new FormData(a, o);
                  Bo(
                    l,
                    {
                      pending: !0,
                      data: h,
                      method: a.method,
                      action: u
                    },
                    null,
                    h
                  );
                }
              } else
                typeof u == "function" && (s.preventDefault(), h = new FormData(a, o), Bo(
                  l,
                  {
                    pending: !0,
                    data: h,
                    method: a.method,
                    action: u
                  },
                  u,
                  h
                ));
            },
            currentTarget: a
          }
        ]
      });
    }
  }
  for (var Rr = 0; Rr < to.length; Rr++) {
    var Ur = to[Rr], C0 = Ur.toLowerCase(), A0 = Ur[0].toUpperCase() + Ur.slice(1);
    It(
      C0,
      "on" + A0
    );
  }
  It(Df, "onAnimationEnd"), It(jf, "onAnimationIteration"), It(Hf, "onAnimationStart"), It("dblclick", "onDoubleClick"), It("focusin", "onFocus"), It("focusout", "onBlur"), It(Hy, "onTransitionRun"), It(ky, "onTransitionStart"), It(By, "onTransitionCancel"), It(kf, "onTransitionEnd"), Xn("onMouseEnter", ["mouseout", "mouseover"]), Xn("onMouseLeave", ["mouseout", "mouseover"]), Xn("onPointerEnter", ["pointerout", "pointerover"]), Xn("onPointerLeave", ["pointerout", "pointerover"]), hn(
    "onChange",
    "change click focusin focusout input keydown keyup selectionchange".split(" ")
  ), hn(
    "onSelect",
    "focusout contextmenu dragend focusin keydown keyup mousedown mouseup selectionchange".split(
      " "
    )
  ), hn("onBeforeInput", [
    "compositionend",
    "keypress",
    "textInput",
    "paste"
  ]), hn(
    "onCompositionEnd",
    "compositionend focusout keydown keypress keyup mousedown".split(" ")
  ), hn(
    "onCompositionStart",
    "compositionstart focusout keydown keypress keyup mousedown".split(" ")
  ), hn(
    "onCompositionUpdate",
    "compositionupdate focusout keydown keypress keyup mousedown".split(" ")
  );
  var pu = "abort canplay canplaythrough durationchange emptied encrypted ended error loadeddata loadedmetadata loadstart pause play playing progress ratechange resize seeked seeking stalled suspend timeupdate volumechange waiting".split(
    " "
  ), N0 = new Set(
    "beforetoggle cancel close invalid load scroll scrollend toggle".split(" ").concat(pu)
  );
  function rh(e, t) {
    t = (t & 4) !== 0;
    for (var l = 0; l < e.length; l++) {
      var n = e[l], a = n.event;
      n = n.listeners;
      e: {
        var u = void 0;
        if (t)
          for (var o = n.length - 1; 0 <= o; o--) {
            var s = n[o], h = s.instance, x = s.currentTarget;
            if (s = s.listener, h !== u && a.isPropagationStopped())
              break e;
            u = s, a.currentTarget = x;
            try {
              u(a);
            } catch (N) {
              ei(N);
            }
            a.currentTarget = null, u = h;
          }
        else
          for (o = 0; o < n.length; o++) {
            if (s = n[o], h = s.instance, x = s.currentTarget, s = s.listener, h !== u && a.isPropagationStopped())
              break e;
            u = s, a.currentTarget = x;
            try {
              u(a);
            } catch (N) {
              ei(N);
            }
            a.currentTarget = null, u = h;
          }
      }
    }
  }
  function be(e, t) {
    var l = t[Ks];
    l === void 0 && (l = t[Ks] = /* @__PURE__ */ new Set());
    var n = e + "__bubble";
    l.has(n) || (sh(t, e, 2, !1), l.add(n));
  }
  function Mr(e, t, l) {
    var n = 0;
    t && (n |= 4), sh(
      l,
      e,
      n,
      t
    );
  }
  var Wi = "_reactListening" + Math.random().toString(36).slice(2);
  function Dr(e) {
    if (!e[Wi]) {
      e[Wi] = !0, $s.forEach(function(l) {
        l !== "selectionchange" && (N0.has(l) || Mr(l, !1, e), Mr(l, !0, e));
      });
      var t = e.nodeType === 9 ? e : e.ownerDocument;
      t === null || t[Wi] || (t[Wi] = !0, Mr("selectionchange", !1, t));
    }
  }
  function sh(e, t, l, n) {
    switch (Ph(t)) {
      case 2:
        var a = Sb;
        break;
      case 8:
        a = Eb;
        break;
      default:
        a = es;
    }
    l = a.bind(
      null,
      t,
      l,
      e
    ), a = void 0, !qc || t !== "touchstart" && t !== "touchmove" && t !== "wheel" || (a = !0), n ? a !== void 0 ? e.addEventListener(t, l, {
      capture: !0,
      passive: a
    }) : e.addEventListener(t, l, !0) : a !== void 0 ? e.addEventListener(t, l, {
      passive: a
    }) : e.addEventListener(t, l, !1);
  }
  function jr(e, t, l, n, a) {
    var u = n;
    if ((t & 1) === 0 && (t & 2) === 0 && n !== null)
      e: for (; ; ) {
        if (n === null) return;
        var o = n.tag;
        if (o === 3 || o === 4) {
          var s = n.stateNode.containerInfo;
          if (s === a) break;
          if (o === 4)
            for (o = n.return; o !== null; ) {
              var h = o.tag;
              if ((h === 3 || h === 4) && o.stateNode.containerInfo === a)
                return;
              o = o.return;
            }
          for (; s !== null; ) {
            if (o = mn(s), o === null) return;
            if (h = o.tag, h === 5 || h === 6 || h === 26 || h === 27) {
              n = u = o;
              continue e;
            }
            s = s.parentNode;
          }
        }
        n = n.return;
      }
    sf(function() {
      var x = u, N = Lc(l), D = [];
      e: {
        var S = Bf.get(e);
        if (S !== void 0) {
          var A = Fu, Z = e;
          switch (e) {
            case "keypress":
              if (Iu(l) === 0) break e;
            case "keydown":
            case "keyup":
              A = dy;
              break;
            case "focusin":
              Z = "focus", A = Qc;
              break;
            case "focusout":
              Z = "blur", A = Qc;
              break;
            case "beforeblur":
            case "afterblur":
              A = Qc;
              break;
            case "click":
              if (l.button === 2) break e;
            case "auxclick":
            case "dblclick":
            case "mousedown":
            case "mousemove":
            case "mouseup":
            case "mouseout":
            case "mouseover":
            case "contextmenu":
              A = mf;
              break;
            case "drag":
            case "dragend":
            case "dragenter":
            case "dragexit":
            case "dragleave":
            case "dragover":
            case "dragstart":
            case "drop":
              A = ey;
              break;
            case "touchcancel":
            case "touchend":
            case "touchmove":
            case "touchstart":
              A = yy;
              break;
            case Df:
            case jf:
            case Hf:
              A = ny;
              break;
            case kf:
              A = py;
              break;
            case "scroll":
            case "scrollend":
              A = Wg;
              break;
            case "wheel":
              A = Ey;
              break;
            case "copy":
            case "cut":
            case "paste":
              A = uy;
              break;
            case "gotpointercapture":
            case "lostpointercapture":
            case "pointercancel":
            case "pointerdown":
            case "pointermove":
            case "pointerout":
            case "pointerover":
            case "pointerup":
              A = vf;
              break;
            case "submit":
              A = vy;
              break;
            case "toggle":
            case "beforetoggle":
              A = Ty;
          }
          var te = (t & 4) !== 0, me = !te && (e === "scroll" || e === "scrollend"), E = te ? S !== null ? S + "Capture" : null : S;
          te = [];
          for (var y = x, z; y !== null; ) {
            var M = y;
            if (z = M.stateNode, M = M.tag, M !== 5 && M !== 26 && M !== 27 || z === null || E === null || (M = qa(y, E), M != null && te.push(
              Su(y, M, z)
            )), me) break;
            y = y.return;
          }
          0 < te.length && (S = new A(
            S,
            Z,
            null,
            l,
            N
          ), D.push({ event: S, listeners: te }));
        }
      }
      if ((t & 7) === 0) {
        e: {
          if (A = e === "mouseover" || e === "pointerover", S = e === "mouseout" || e === "pointerout", A && l !== Bc && (Z = l.relatedTarget || l.fromElement) && (mn(Z) || Z[qn]))
            break e;
          (S || A) && (Z = N.window === N ? N : (A = N.ownerDocument) ? A.defaultView || A.parentWindow : window, S ? (A = l.relatedTarget || l.toElement, S = x, A = A ? mn(A) : null, A !== null && (me = T(A), te = A.tag, A !== me || te !== 5 && te !== 27 && te !== 6) && (A = null)) : (S = null, A = x), S !== A && (te = mf, M = "onMouseLeave", E = "onMouseEnter", y = "mouse", (e === "pointerout" || e === "pointerover") && (te = vf, M = "onPointerLeave", E = "onPointerEnter", y = "pointer"), me = S == null ? Z : Ya(S), z = A == null ? Z : Ya(A), Z = new te(
            M,
            y + "leave",
            S,
            l,
            N
          ), Z.target = me, Z.relatedTarget = z, M = null, mn(N) === x && (te = new te(
            E,
            y + "enter",
            A,
            l,
            N
          ), te.target = z, te.relatedTarget = me, M = te), me = M, te = S && A ? De(
            S,
            A,
            w0
          ) : null, S !== null && fh(
            D,
            Z,
            S,
            te,
            !1
          ), A !== null && me !== null && fh(
            D,
            me,
            A,
            te,
            !0
          )));
        }
        e: {
          if (S = x ? Ya(x) : window, A = S.nodeName && S.nodeName.toLowerCase(), A === "select" || A === "input" && S.type === "file")
            var F = Tf;
          else if (Ef(S))
            if (_f)
              F = My;
            else {
              F = Ry;
              var Se = Oy;
            }
          else
            A = S.nodeName, !A || A.toLowerCase() !== "input" || S.type !== "checkbox" && S.type !== "radio" ? x && kc(x.elementType) && (F = Tf) : F = Uy;
          if (F && (F = F(e, x))) {
            xf(
              D,
              F,
              l,
              N
            );
            break e;
          }
          Se && Se(e, S, x);
        }
        switch (Se = x ? Ya(x) : window, e) {
          case "focusin":
            (Ef(Se) || Se.contentEditable === "true") && ($n = Se, Wc = x, Ia = null);
            break;
          case "focusout":
            Ia = Wc = $n = null;
            break;
          case "mousedown":
            Pc = !0;
            break;
          case "contextmenu":
          case "mouseup":
          case "dragend":
            Pc = !1, Uf(D, l, N);
            break;
          case "selectionchange":
            if (jy) break;
          case "keydown":
          case "keyup":
            Uf(D, l, N);
        }
        var ue;
        if (Kc)
          e: {
            switch (e) {
              case "compositionstart":
                var oe = "onCompositionStart";
                break e;
              case "compositionend":
                oe = "onCompositionEnd";
                break e;
              case "compositionupdate":
                oe = "onCompositionUpdate";
                break e;
            }
            oe = void 0;
          }
        else
          In ? pf(e, l) && (oe = "onCompositionEnd") : e === "keydown" && l.keyCode === 229 && (oe = "onCompositionStart");
        oe && (gf && l.locale !== "ko" && (In || oe !== "onCompositionStart" ? oe === "onCompositionEnd" && In && (ue = ff()) : (kl = N, Gc = "value" in kl ? kl.value : kl.textContent, In = !0)), Se = Pi(x, oe), 0 < Se.length && (oe = new hf(
          oe,
          e,
          null,
          l,
          N
        ), D.push({ event: oe, listeners: Se }), ue ? oe.data = ue : (ue = Sf(l), ue !== null && (oe.data = ue)))), (ue = zy ? Cy(e, l) : Ay(e, l)) && (oe = Pi(x, "onBeforeInput"), 0 < oe.length && (Se = new hf(
          "onBeforeInput",
          "beforeinput",
          null,
          l,
          N
        ), D.push({
          event: Se,
          listeners: oe
        }), Se.data = ue)), z0(
          D,
          e,
          x,
          l,
          N
        );
      }
      rh(D, t);
    });
  }
  function Su(e, t, l) {
    return {
      instance: e,
      listener: t,
      currentTarget: l
    };
  }
  function Pi(e, t) {
    for (var l = t + "Capture", n = []; e !== null; ) {
      var a = e, u = a.stateNode;
      if (a = a.tag, a !== 5 && a !== 26 && a !== 27 || u === null || (a = qa(e, l), a != null && n.unshift(
        Su(e, a, u)
      ), a = qa(e, t), a != null && n.push(
        Su(e, a, u)
      )), e.tag === 3) return n;
      e = e.return;
    }
    return [];
  }
  function w0(e) {
    if (e === null) return null;
    do
      e = e.return;
    while (e && e.tag !== 5 && e.tag !== 27);
    return e || null;
  }
  function fh(e, t, l, n, a) {
    for (var u = t._reactName, o = []; l !== null && l !== n; ) {
      var s = l, h = s.alternate, x = s.stateNode;
      if (s = s.tag, h !== null && h === n) break;
      s !== 5 && s !== 26 && s !== 27 || x === null || (h = x, a ? (x = qa(l, u), x != null && o.unshift(
        Su(l, x, h)
      )) : a || (x = qa(l, u), x != null && o.push(
        Su(l, x, h)
      ))), l = l.return;
    }
    o.length !== 0 && e.push({ event: t, listeners: o });
  }
  var O0 = /\r\n?/g, R0 = /\u0000|\uFFFD/g;
  function dh(e) {
    return (typeof e == "string" ? e : "" + e).replace(O0, `
`).replace(R0, "");
  }
  function mh(e, t) {
    return t = dh(t), dh(e) === t;
  }
  function Oe(e, t, l, n, a, u) {
    switch (l) {
      case "children":
        if (typeof n == "string")
          t === "body" || t === "textarea" && n === "" || Zn(e, n);
        else if (typeof n == "number" || typeof n == "bigint")
          t !== "body" && Zn(e, "" + n);
        else return;
        break;
      case "className":
        Zu(e, "class", n);
        break;
      case "tabIndex":
        Zu(e, "tabindex", n);
        break;
      case "dir":
      case "role":
      case "viewBox":
      case "width":
      case "height":
        Zu(e, l, n);
        break;
      case "style":
        of(e, n, u);
        return;
      case "data":
        if (t !== "object") {
          Zu(e, "data", n);
          break;
        }
      case "src":
      case "href":
        if (n === "" && (t !== "a" || l !== "href")) {
          e.removeAttribute(l);
          break;
        }
        if (n == null || typeof n == "function" || typeof n == "symbol" || typeof n == "boolean") {
          e.removeAttribute(l);
          break;
        }
        n = Ku(n), e.setAttribute(l, n);
        break;
      case "action":
      case "formAction":
        if (typeof n == "function") {
          e.setAttribute(
            l,
            "javascript:throw new Error('A React form was unexpectedly submitted. If you called form.submit() manually, consider using form.requestSubmit() instead. If you\\'re trying to use event.stopPropagation() in a submit event handler, consider also calling event.preventDefault().')"
          );
          break;
        } else
          typeof u == "function" && (l === "formAction" ? (t !== "input" && Oe(e, t, "name", a.name, a, null), Oe(
            e,
            t,
            "formEncType",
            a.formEncType,
            a,
            null
          ), Oe(
            e,
            t,
            "formMethod",
            a.formMethod,
            a,
            null
          ), Oe(
            e,
            t,
            "formTarget",
            a.formTarget,
            a,
            null
          )) : (Oe(e, t, "encType", a.encType, a, null), Oe(e, t, "method", a.method, a, null), Oe(e, t, "target", a.target, a, null)));
        if (n == null || typeof n == "symbol" || typeof n == "boolean") {
          e.removeAttribute(l);
          break;
        }
        n = Ku(n), e.setAttribute(l, n);
        break;
      case "onClick":
        n != null && (e.onclick = nl);
        return;
      case "onScroll":
        n != null && be("scroll", e);
        return;
      case "onScrollEnd":
        n != null && be("scrollend", e);
        return;
      case "dangerouslySetInnerHTML":
        if (n != null) {
          if (typeof n != "object" || !("__html" in n))
            throw Error(r(61));
          if (l = n.__html, l != null) {
            if (a.children != null) throw Error(r(60));
            u?.__html !== l && (e.innerHTML = l);
          }
        }
        break;
      case "multiple":
        e.multiple = n && typeof n != "function" && typeof n != "symbol";
        break;
      case "muted":
        e.muted = n && typeof n != "function" && typeof n != "symbol";
        break;
      case "suppressContentEditableWarning":
      case "suppressHydrationWarning":
      case "defaultValue":
      case "defaultChecked":
      case "innerHTML":
      case "ref":
        break;
      case "autoFocus":
        break;
      case "xlinkHref":
        if (n == null || typeof n == "function" || typeof n == "boolean" || typeof n == "symbol") {
          e.removeAttribute("xlink:href");
          break;
        }
        l = Ku(n), e.setAttributeNS(
          "http://www.w3.org/1999/xlink",
          "xlink:href",
          l
        );
        break;
      case "contentEditable":
      case "spellCheck":
      case "draggable":
      case "value":
      case "autoReverse":
      case "externalResourcesRequired":
      case "focusable":
      case "preserveAlpha":
        n != null && typeof n != "function" && typeof n != "symbol" ? e.setAttribute(l, n) : e.removeAttribute(l);
        break;
      case "inert":
      case "allowFullScreen":
      case "async":
      case "autoPlay":
      case "controls":
      case "credentialless":
      case "default":
      case "defer":
      case "disabled":
      case "disablePictureInPicture":
      case "disableRemotePlayback":
      case "formNoValidate":
      case "hidden":
      case "loop":
      case "noModule":
      case "noValidate":
      case "open":
      case "playsInline":
      case "readOnly":
      case "required":
      case "reversed":
      case "scoped":
      case "seamless":
      case "itemScope":
        n && typeof n != "function" && typeof n != "symbol" ? e.setAttribute(l, "") : e.removeAttribute(l);
        break;
      case "capture":
      case "download":
        n === !0 ? e.setAttribute(l, "") : n !== !1 && n != null && typeof n != "function" && typeof n != "symbol" ? e.setAttribute(l, n) : e.removeAttribute(l);
        break;
      case "cols":
      case "rows":
      case "size":
      case "span":
        n != null && typeof n != "function" && typeof n != "symbol" && !isNaN(n) && 1 <= n ? e.setAttribute(l, n) : e.removeAttribute(l);
        break;
      case "rowSpan":
      case "start":
        n == null || typeof n == "function" || typeof n == "symbol" || isNaN(n) ? e.removeAttribute(l) : e.setAttribute(l, n);
        break;
      case "popover":
        be("beforetoggle", e), be("toggle", e), Qu(e, "popover", n);
        break;
      case "xlinkActuate":
        gl(
          e,
          "http://www.w3.org/1999/xlink",
          "xlink:actuate",
          n
        );
        break;
      case "xlinkArcrole":
        gl(
          e,
          "http://www.w3.org/1999/xlink",
          "xlink:arcrole",
          n
        );
        break;
      case "xlinkRole":
        gl(
          e,
          "http://www.w3.org/1999/xlink",
          "xlink:role",
          n
        );
        break;
      case "xlinkShow":
        gl(
          e,
          "http://www.w3.org/1999/xlink",
          "xlink:show",
          n
        );
        break;
      case "xlinkTitle":
        gl(
          e,
          "http://www.w3.org/1999/xlink",
          "xlink:title",
          n
        );
        break;
      case "xlinkType":
        gl(
          e,
          "http://www.w3.org/1999/xlink",
          "xlink:type",
          n
        );
        break;
      case "xmlBase":
        gl(
          e,
          "http://www.w3.org/XML/1998/namespace",
          "xml:base",
          n
        );
        break;
      case "xmlLang":
        gl(
          e,
          "http://www.w3.org/XML/1998/namespace",
          "xml:lang",
          n
        );
        break;
      case "xmlSpace":
        gl(
          e,
          "http://www.w3.org/XML/1998/namespace",
          "xml:space",
          n
        );
        break;
      case "is":
        Qu(e, "is", n);
        break;
      case "innerText":
      case "textContent":
        return;
      default:
        if (!(2 < l.length) || l[0] !== "o" && l[0] !== "O" || l[1] !== "n" && l[1] !== "N")
          l = $g.get(l) || l, Qu(e, l, n);
        else return;
    }
    Te = !0;
  }
  function Hr(e, t, l, n, a, u) {
    switch (l) {
      case "style":
        of(e, n, u);
        return;
      case "dangerouslySetInnerHTML":
        if (n != null) {
          if (typeof n != "object" || !("__html" in n))
            throw Error(r(61));
          if (l = n.__html, l != null) {
            if (a.children != null) throw Error(r(60));
            u?.__html !== l && (e.innerHTML = l);
          }
        }
        break;
      case "children":
        if (typeof n == "string") Zn(e, n);
        else if (typeof n == "number" || typeof n == "bigint")
          Zn(e, "" + n);
        else return;
        break;
      case "onScroll":
        n != null && be("scroll", e);
        return;
      case "onScrollEnd":
        n != null && be("scrollend", e);
        return;
      case "onClick":
        n != null && (e.onclick = nl);
        return;
      case "suppressContentEditableWarning":
      case "suppressHydrationWarning":
      case "innerHTML":
      case "ref":
        return;
      case "innerText":
      case "textContent":
        return;
      default:
        if (!Fs.hasOwnProperty(l))
          e: {
            if (l[0] === "o" && l[1] === "n" && (a = l.endsWith("Capture"), u = l.slice(2, a ? l.length - 7 : void 0), t = e[pt] || null, t = t != null ? t[l] : null, typeof t == "function" && e.removeEventListener(u, t, a), typeof n == "function")) {
              typeof t != "function" && t !== null && (l in e ? e[l] = null : e.hasAttribute(l) && e.removeAttribute(l)), e.addEventListener(u, n, a);
              break e;
            }
            Te = !0, l in e ? e[l] = n : n === !0 ? e.setAttribute(l, "") : Qu(e, l, n);
          }
        return;
    }
    Te = !0;
  }
  function ft(e, t, l) {
    switch (t) {
      case "div":
      case "span":
      case "svg":
      case "path":
      case "a":
      case "g":
      case "p":
      case "li":
        break;
      case "img":
        be("error", e), be("load", e);
        var n = !1, a = !1, u;
        for (u in l)
          if (l.hasOwnProperty(u)) {
            var o = l[u];
            if (o != null)
              switch (u) {
                case "src":
                  n = !0;
                  break;
                case "srcSet":
                  a = !0;
                  break;
                case "children":
                case "dangerouslySetInnerHTML":
                  throw Error(r(137, t));
                default:
                  Oe(e, t, u, o, l, null);
              }
          }
        a && Oe(e, t, "srcSet", l.srcSet, l, null), n && Oe(e, t, "src", l.src, l, null);
        return;
      case "input":
        be("invalid", e);
        var s = u = o = a = null, h = null, x = null;
        for (n in l)
          if (l.hasOwnProperty(n)) {
            var N = l[n];
            if (N != null)
              switch (n) {
                case "name":
                  a = N;
                  break;
                case "type":
                  o = N;
                  break;
                case "checked":
                  h = N;
                  break;
                case "defaultChecked":
                  x = N;
                  break;
                case "value":
                  u = N;
                  break;
                case "defaultValue":
                  s = N;
                  break;
                case "children":
                case "dangerouslySetInnerHTML":
                  if (N != null)
                    throw Error(r(137, t));
                  break;
                default:
                  Oe(e, t, n, N, l, null);
              }
          }
        nf(
          e,
          u,
          s,
          h,
          x,
          o,
          a,
          !1
        );
        return;
      case "select":
        be("invalid", e), n = o = u = null;
        for (a in l)
          if (l.hasOwnProperty(a) && (s = l[a], s != null))
            switch (a) {
              case "value":
                u = s;
                break;
              case "defaultValue":
                o = s;
                break;
              case "multiple":
                n = s;
              default:
                Oe(e, t, a, s, l, null);
            }
        t = u, l = o, e.multiple = !!n, t != null ? Qn(e, !!n, t, !1) : l != null && Qn(e, !!n, l, !0);
        return;
      case "textarea":
        be("invalid", e), u = a = n = null;
        for (o in l)
          if (l.hasOwnProperty(o) && (s = l[o], s != null))
            switch (o) {
              case "value":
                n = s;
                break;
              case "defaultValue":
                a = s;
                break;
              case "children":
                u = s;
                break;
              case "dangerouslySetInnerHTML":
                if (s != null) throw Error(r(91));
                break;
              default:
                Oe(e, t, o, s, l, null);
            }
        uf(e, n, a, u);
        return;
      case "option":
        for (h in l)
          l.hasOwnProperty(h) && (n = l[h], n != null) && (h === "selected" ? e.selected = n && typeof n != "function" && typeof n != "symbol" : Oe(e, t, h, n, l, null));
        return;
      case "dialog":
        be("beforetoggle", e), be("toggle", e), be("cancel", e), be("close", e);
        break;
      case "iframe":
      case "object":
        be("load", e);
        break;
      case "video":
      case "audio":
        for (n = 0; n < pu.length; n++)
          be(pu[n], e);
        break;
      case "image":
        be("error", e), be("load", e);
        break;
      case "details":
        be("toggle", e);
        break;
      case "embed":
      case "source":
      case "link":
        be("error", e), be("load", e);
      case "area":
      case "base":
      case "br":
      case "col":
      case "hr":
      case "keygen":
      case "meta":
      case "param":
      case "track":
      case "wbr":
      case "menuitem":
        for (x in l)
          if (l.hasOwnProperty(x) && (n = l[x], n != null))
            switch (x) {
              case "children":
              case "dangerouslySetInnerHTML":
                throw Error(r(137, t));
              default:
                Oe(e, t, x, n, l, null);
            }
        return;
      default:
        if (kc(t)) {
          for (N in l)
            l.hasOwnProperty(N) && (n = l[N], n !== void 0 && Hr(
              e,
              t,
              N,
              n,
              l,
              void 0
            ));
          return;
        }
    }
    for (s in l)
      l.hasOwnProperty(s) && (n = l[s], n != null && Oe(e, t, s, n, l, null));
  }
  var U0 = {};
  function M0(e, t, l, n) {
    switch (t) {
      case "div":
      case "span":
      case "svg":
      case "path":
      case "a":
      case "g":
      case "p":
      case "li":
        break;
      case "input":
        var a = null, u = null, o = null, s = null, h = null, x = null, N = null;
        for (A in l) {
          var D = l[A];
          if (l.hasOwnProperty(A) && D != null)
            switch (A) {
              case "checked":
                break;
              case "value":
                break;
              case "defaultValue":
                h = D;
              default:
                n.hasOwnProperty(A) || Oe(e, t, A, null, n, D);
            }
        }
        for (var S in n) {
          var A = n[S];
          if (D = l[S], n.hasOwnProperty(S) && (A != null || D != null))
            switch (S) {
              case "type":
                A !== D && (Te = !0), u = A;
                break;
              case "name":
                A !== D && (Te = !0), a = A;
                break;
              case "checked":
                A !== D && (Te = !0), x = A;
                break;
              case "defaultChecked":
                A !== D && (Te = !0), N = A;
                break;
              case "value":
                A !== D && (Te = !0), o = A;
                break;
              case "defaultValue":
                A !== D && (Te = !0), s = A;
                break;
              case "children":
              case "dangerouslySetInnerHTML":
                if (A != null)
                  throw Error(r(137, t));
                break;
              default:
                A !== D && Oe(
                  e,
                  t,
                  S,
                  A,
                  n,
                  D
                );
            }
        }
        jc(
          e,
          o,
          s,
          h,
          x,
          N,
          u,
          a
        );
        return;
      case "select":
        A = o = s = S = null;
        for (u in l)
          if (h = l[u], l.hasOwnProperty(u) && h != null)
            switch (u) {
              case "value":
                break;
              case "multiple":
                A = h;
              default:
                n.hasOwnProperty(u) || Oe(
                  e,
                  t,
                  u,
                  null,
                  n,
                  h
                );
            }
        for (a in n)
          if (u = n[a], h = l[a], n.hasOwnProperty(a) && (u != null || h != null))
            switch (a) {
              case "value":
                u !== h && (Te = !0), S = u;
                break;
              case "defaultValue":
                u !== h && (Te = !0), s = u;
                break;
              case "multiple":
                u !== h && (Te = !0), o = u;
              default:
                u !== h && Oe(
                  e,
                  t,
                  a,
                  u,
                  n,
                  h
                );
            }
        t = s, l = o, n = A, S != null ? Qn(e, !!l, S, !1) : !!n != !!l && (t != null ? Qn(e, !!l, t, !0) : Qn(e, !!l, l ? [] : "", !1));
        return;
      case "textarea":
        A = S = null;
        for (s in l)
          if (a = l[s], l.hasOwnProperty(s) && a != null && !n.hasOwnProperty(s))
            switch (s) {
              case "value":
                break;
              case "children":
                break;
              default:
                Oe(e, t, s, null, n, a);
            }
        for (o in n)
          if (a = n[o], u = l[o], n.hasOwnProperty(o) && (a != null || u != null))
            switch (o) {
              case "value":
                a !== u && (Te = !0), S = a;
                break;
              case "defaultValue":
                a !== u && (Te = !0), A = a;
                break;
              case "children":
                break;
              case "dangerouslySetInnerHTML":
                if (a != null) throw Error(r(91));
                break;
              default:
                a !== u && Oe(e, t, o, a, n, u);
            }
        af(e, S, A);
        return;
      case "option":
        for (var Z in l)
          S = l[Z], l.hasOwnProperty(Z) && S != null && !n.hasOwnProperty(Z) && (Z === "selected" ? e.selected = !1 : Oe(
            e,
            t,
            Z,
            null,
            n,
            S
          ));
        for (h in n)
          S = n[h], A = l[h], n.hasOwnProperty(h) && S !== A && (S != null || A != null) && (h === "selected" ? (S !== A && (Te = !0), e.selected = S && typeof S != "function" && typeof S != "symbol") : Oe(
            e,
            t,
            h,
            S,
            n,
            A
          ));
        return;
      case "img":
      case "link":
      case "area":
      case "base":
      case "br":
      case "col":
      case "embed":
      case "hr":
      case "keygen":
      case "meta":
      case "param":
      case "source":
      case "track":
      case "wbr":
      case "menuitem":
        for (var te in l)
          S = l[te], l.hasOwnProperty(te) && S != null && !n.hasOwnProperty(te) && Oe(e, t, te, null, n, S);
        for (x in n)
          if (S = n[x], A = l[x], n.hasOwnProperty(x) && S !== A && (S != null || A != null))
            switch (x) {
              case "children":
              case "dangerouslySetInnerHTML":
                if (S != null)
                  throw Error(r(137, t));
                break;
              default:
                Oe(
                  e,
                  t,
                  x,
                  S,
                  n,
                  A
                );
            }
        return;
      default:
        if (kc(t)) {
          for (var me in l)
            S = l[me], l.hasOwnProperty(me) && S !== void 0 && !n.hasOwnProperty(me) && Hr(
              e,
              t,
              me,
              void 0,
              n,
              S
            );
          for (N in n)
            S = n[N], A = l[N], !n.hasOwnProperty(N) || S === A || S === void 0 && A === void 0 || Hr(
              e,
              t,
              N,
              S,
              n,
              A
            );
          return;
        }
    }
    for (var E in l)
      S = l[E], l.hasOwnProperty(E) && S != null && !n.hasOwnProperty(E) && Oe(e, t, E, null, n, S);
    for (D in n)
      S = n[D], A = l[D], !n.hasOwnProperty(D) || S === A || S == null && A == null || Oe(e, t, D, S, n, A);
  }
  function hh(e) {
    switch (e) {
      case "css":
      case "script":
      case "font":
      case "img":
      case "image":
      case "input":
      case "link":
        return !0;
      default:
        return !1;
    }
  }
  function D0() {
    if (typeof performance.getEntriesByType == "function") {
      for (var e = 0, t = 0, l = performance.getEntriesByType("resource"), n = 0; n < l.length; n++) {
        var a = l[n], u = a.transferSize, o = a.initiatorType, s = a.duration;
        if (u && s && hh(o)) {
          for (o = 0, s = a.responseEnd, n += 1; n < l.length; n++) {
            var h = l[n], x = h.startTime;
            if (x > s) break;
            var N = h.transferSize, D = h.initiatorType;
            N && hh(D) && (h = h.responseEnd, o += N * (h < s ? 1 : (s - x) / (h - x)));
          }
          if (--n, t += 8 * (u + o) / (a.duration / 1e3), e++, 10 < e) break;
        }
      }
      if (0 < e) return t / e / 1e6;
    }
    return navigator.connection && (e = navigator.connection.downlink, typeof e == "number") ? e : 5;
  }
  var kr = null, Br = null;
  function Eu(e) {
    return e.nodeType === 9 ? e : e.ownerDocument;
  }
  function vh(e) {
    switch (e) {
      case "http://www.w3.org/2000/svg":
        return 1;
      case "http://www.w3.org/1998/Math/MathML":
        return 2;
      default:
        return 0;
    }
  }
  function gh(e, t) {
    if (e === 0)
      switch (t) {
        case "svg":
          return 1;
        case "math":
          return 2;
        default:
          return 0;
      }
    return e === 1 && t === "foreignObject" ? 0 : e;
  }
  function yh(e, t, l, n) {
    return l = Eu(
      l
    ).createElement(e), l[it] = n, l[pt] = t, ft(l, e, t), et(l), l;
  }
  function Lr(e, t) {
    return e === "textarea" || e === "noscript" || typeof t.children == "string" || typeof t.children == "number" || typeof t.children == "bigint" || typeof t.dangerouslySetInnerHTML == "object" && t.dangerouslySetInnerHTML !== null && t.dangerouslySetInnerHTML.__html != null;
  }
  var Yr = null;
  function j0() {
    var e = window.event;
    return e && e.type === "popstate" ? e === Yr ? !1 : (Yr = e, !0) : (Yr = null, !1);
  }
  var qr = typeof setTimeout == "function" ? setTimeout : void 0, H0 = typeof clearTimeout == "function" ? clearTimeout : void 0, bh = typeof Promise == "function" ? Promise : void 0, ph = typeof requestAnimationFrame == "function" ? requestAnimationFrame : qr, k0 = typeof queueMicrotask == "function" ? queueMicrotask : typeof bh < "u" ? function(e) {
    return bh.resolve(null).then(e).catch(B0);
  } : qr;
  function B0(e) {
    setTimeout(function() {
      throw e;
    });
  }
  function nn(e) {
    return e === "head";
  }
  function Sh(e, t) {
    var l = t, n = 0;
    do {
      var a = l.nextSibling;
      if (e.removeChild(l), a && a.nodeType === 8)
        if (l = a.data, l === "/$" || l === "/&") {
          if (n === 0) {
            e.removeChild(a), wa(t);
            return;
          }
          n--;
        } else if (l === "$" || l === "$?" || l === "$~" || l === "$!" || l === "&")
          n++;
        else if (l === "html")
          Ir(
            e.ownerDocument.documentElement
          );
        else if (l === "head") {
          l = e.ownerDocument.head, Ir(l);
          for (var u = l.firstChild; u; ) {
            var o = u.nextSibling, s = u.nodeName;
            u[La] || s === "SCRIPT" || s === "STYLE" || s === "LINK" && u.rel.toLowerCase() === "stylesheet" || l.removeChild(u), u = o;
          }
        } else
          l === "body" && Ir(e.ownerDocument.body);
      l = a;
    } while (l);
    wa(t);
  }
  function Eh(e, t) {
    var l = e;
    e = 0;
    do {
      var n = l.nextSibling;
      if (l.nodeType === 1 ? t ? (l._stashedDisplay = l.style.display, l.style.display = "none") : (l.style.display = l._stashedDisplay || "", l.getAttribute("style") === "" && l.removeAttribute("style")) : l.nodeType === 3 && (t ? (l._stashedText = l.nodeValue, l.nodeValue = "") : l.nodeValue = l._stashedText || ""), n && n.nodeType === 8)
        if (l = n.data, l === "/$") {
          if (e === 0) break;
          e--;
        } else
          l !== "$" && l !== "$?" && l !== "$~" && l !== "$!" || e++;
      l = n;
    } while (l);
  }
  function xh(e, t, l) {
    if (t = CSS.escape(t) !== t ? "r-" + btoa(t).replace(/=/g, "") : t, e.style.viewTransitionName = t, l != null && (e.style.viewTransitionClass = l), l = getComputedStyle(e), l.display === "inline") {
      if (t = e.getClientRects(), t.length === 1) var n = 1;
      else
        for (var a = n = 0; a < t.length; a++) {
          var u = t[a];
          0 < u.width && 0 < u.height && n++;
        }
      n === 1 && (e = e.style, e.display = t.length === 1 ? "inline-block" : "block", e.marginTop = "-" + l.paddingTop, e.marginBottom = "-" + l.paddingBottom);
    }
  }
  function Th(e, t) {
    e = e.style, t = t.style;
    var l = t != null ? t.hasOwnProperty("viewTransitionName") ? t.viewTransitionName : t.hasOwnProperty("view-transition-name") ? t["view-transition-name"] : null : null;
    e.viewTransitionName = l == null || typeof l == "boolean" ? "" : ("" + l).trim(), l = t != null ? t.hasOwnProperty("viewTransitionClass") ? t.viewTransitionClass : t.hasOwnProperty("view-transition-class") ? t["view-transition-class"] : null : null, e.viewTransitionClass = l == null || typeof l == "boolean" ? "" : ("" + l).trim(), e.display === "inline-block" && (t == null ? e.display = e.margin = "" : (l = t.display, e.display = l == null || typeof l == "boolean" ? "" : l, l = t.margin, l != null ? e.margin = l : (l = t.hasOwnProperty("marginTop") ? t.marginTop : t["margin-top"], e.marginTop = l == null || typeof l == "boolean" ? "" : l, t = t.hasOwnProperty("marginBottom") ? t.marginBottom : t["margin-bottom"], e.marginBottom = t == null || typeof t == "boolean" ? "" : t)));
  }
  function L0(e, t, l) {
    return l = l.ownerDocument.defaultView, {
      rect: e,
      abs: t.position === "absolute" || t.position === "fixed",
      clip: t.clipPath !== "none" || t.overflow !== "visible" || t.filter !== "none" || t.mask !== "none" || t.mask !== "none" || t.borderRadius !== "0px",
      view: 0 <= e.bottom && 0 <= e.right && e.top <= l.innerHeight && e.left <= l.innerWidth
    };
  }
  function Gr(e) {
    var t = e.getBoundingClientRect(), l = getComputedStyle(e);
    return L0(t, l, e);
  }
  function Y0(e) {
    return e.documentElement.clientHeight;
  }
  function q0(e) {
    this.addEventListener("load", e), this.addEventListener("error", e);
  }
  function G0(e, t, l, n, a, u, o, s, h) {
    var x = t.nodeType === 9 ? t : t.ownerDocument;
    try {
      var N = x.startViewTransition({
        update: function() {
          var S = x.defaultView, A = S.navigation && S.navigation.transition, Z = x.fonts.status;
          n();
          var te = [];
          if (Z === "loaded" && (Y0(x), x.fonts.status === "loading" && te.push(x.fonts.ready)), Z = te.length, e !== null)
            for (var me = e.suspenseyImages, E = 0, y = 0; y < me.length; y++) {
              var z = me[y];
              if (!z.complete) {
                var M = z.getBoundingClientRect();
                if (0 < M.bottom && 0 < M.right && M.top < S.innerHeight && M.left < S.innerWidth) {
                  if (E += Xh(z), E > lc) {
                    te.length = Z;
                    break;
                  }
                  z = new Promise(
                    q0.bind(z)
                  ), te.push(z);
                }
              }
            }
          if (0 < te.length)
            return S = Promise.race([
              Promise.all(te),
              new Promise(function(F) {
                return setTimeout(F, 500);
              })
            ]).then(a, a), (A ? Promise.allSettled([A.finished, S]) : S).then(u, u);
          if (a(), A)
            return A.finished.then(
              u,
              u
            );
          u();
        },
        types: l
      });
      x.__reactViewTransition = N;
      var D = [];
      return N.ready.then(
        function() {
          for (var S = x.documentElement.getAnimations({
            subtree: !0
          }), A = 0; A < S.length; A++) {
            var Z = S[A], te = Z.effect, me = te.pseudoElement;
            if (me != null && me.startsWith("::view-transition")) {
              D.push(Z), Z = te.getKeyframes();
              for (var E = me = void 0, y = !0, z = 0; z < Z.length; z++) {
                var M = Z[z], F = M.width;
                if (me === void 0) me = F;
                else if (me !== F) {
                  y = !1;
                  break;
                }
                if (F = M.height, E === void 0) E = F;
                else if (E !== F) {
                  y = !1;
                  break;
                }
                delete M.width, delete M.height, M.transform === "none" && delete M.transform;
              }
              y && me !== void 0 && E !== void 0 && (te.setKeyframes(Z), y = getComputedStyle(
                te.target,
                te.pseudoElement
              ), y.width !== me || y.height !== E) && (y = Z[0], y.width = me, y.height = E, y = Z[Z.length - 1], y.width = me, y.height = E, te.setKeyframes(Z));
            }
          }
          o();
        },
        function(S) {
          x.__reactViewTransition === N && (x.__reactViewTransition = null);
          try {
            typeof S == "object" && S !== null && S.name === "InvalidStateError" && (S.message === "View transition was skipped because document visibility state is hidden." || S.message === "Skipping view transition because document visibility state has become hidden." || S.message === "Skipping view transition because viewport size changed." || S.message === "Transition was aborted because of invalid state") && (S = null), S !== null && h(S);
          } finally {
            n(), a(), o();
          }
        }
      ), N.finished.finally(function() {
        for (var S = 0; S < D.length; S++)
          D[S].cancel();
        x.__reactViewTransition === N && (x.__reactViewTransition = null), s();
      }), N;
    } catch {
      return n(), a(), o(), null;
    }
  }
  function Dn(e, t) {
    this._scope = document.documentElement, this._selector = "::view-transition-" + e + "(" + t + ")";
  }
  Dn.prototype.animate = function(e, t) {
    return t = typeof t == "number" ? { duration: t } : le({}, t), t.pseudoElement = this._selector, this._scope.animate(e, t);
  }, Dn.prototype.getAnimations = function() {
    for (var e = this._scope, t = this._selector, l = e.getAnimations({ subtree: !0 }), n = [], a = 0; a < l.length; a++) {
      var u = l[a].effect;
      u !== null && u.target === e && u.pseudoElement === t && n.push(l[a]);
    }
    return n;
  }, Dn.prototype.getComputedStyle = function() {
    return getComputedStyle(this._scope, this._selector);
  };
  function _h(e) {
    return {
      name: e,
      group: new Dn("group", e),
      imagePair: new Dn("image-pair", e),
      old: new Dn("old", e),
      new: new Dn("new", e)
    };
  }
  function jt(e) {
    this._fragmentFiber = e, this._observers = this._eventListeners = null;
  }
  jt.prototype.addEventListener = function(e, t, l) {
    var n = null, a = null;
    if (!(l != null && typeof l != "boolean" && (n = l.signal || null, n !== null && n.aborted))) {
      this._eventListeners === null && (this._eventListeners = []);
      var u = this._eventListeners;
      if (Ch(u, e, t, l) === -1) {
        var o = this, s = t;
        l != null && typeof l != "boolean" && l.once === !0 && (s = function(h) {
          o.removeEventListener(
            e,
            t,
            l
          ), typeof t == "function" ? t.call(this, h) : t.handleEvent(h);
        }), n !== null && (a = o.removeEventListener.bind(
          o,
          e,
          t,
          l
        ), n.addEventListener("abort", a, { once: !0 }), a = n.removeEventListener.bind(n, "abort", a)), n = Ta(l), u.push({
          type: e,
          listener: t,
          optionsOrUseCapture: l,
          attachedListener: s,
          cleanup: a
        }), p(
          this._fragmentFiber.child,
          !1,
          V0,
          e,
          s,
          n
        );
      }
      this._eventListeners = u;
    }
  };
  function V0(e, t, l, n) {
    return Q(e).addEventListener(
      t,
      l,
      n
    ), !1;
  }
  jt.prototype.removeEventListener = function(e, t, l) {
    var n = this._eventListeners;
    if (n !== null && (t = Ch(
      n,
      e,
      t,
      l
    ), t !== -1)) {
      var a = n[t];
      l = a.attachedListener;
      var u = a.cleanup;
      a = Ta(a.optionsOrUseCapture), p(
        this._fragmentFiber.child,
        !1,
        X0,
        e,
        l,
        a
      ), n.splice(t, 1), u !== null && u();
    }
  };
  function X0(e, t, l, n) {
    return Q(e).removeEventListener(
      t,
      l,
      n
    ), !1;
  }
  function Ta(e) {
    return e != null && typeof e != "boolean" && (e.once === !0 || e.signal instanceof AbortSignal) ? { capture: e.capture, passive: e.passive } : e;
  }
  function zh(e) {
    return e == null ? "c=0" : typeof e == "boolean" ? "c=" + (e ? "1" : "0") : "c=" + (e.capture ? "1" : "0");
  }
  function Ch(e, t, l, n) {
    if (e.length === 0) return -1;
    n = zh(n);
    for (var a = 0; a < e.length; a++) {
      var u = e[a];
      if (u.type === t && u.listener === l && zh(u.optionsOrUseCapture) === n)
        return a;
    }
    return -1;
  }
  jt.prototype.dispatchEvent = function(e) {
    var t = H(
      this._fragmentFiber
    );
    if (t === null) return !0;
    t = Q(t);
    var l = this._eventListeners;
    if (l !== null && 0 < l.length || !e.bubbles) {
      var n = t.nodeType === 9 ? t.createComment("") : document.createTextNode("");
      if (l)
        for (var a = 0; a < l.length; a++) {
          var u = l[a];
          n.addEventListener(
            u.type,
            u.attachedListener,
            Ta(u.optionsOrUseCapture)
          );
        }
      if (t.appendChild(n), e = n.dispatchEvent(e), l)
        for (a = 0; a < l.length; a++)
          u = l[a], n.removeEventListener(
            u.type,
            u.attachedListener,
            Ta(u.optionsOrUseCapture)
          );
      return t.removeChild(n), e;
    }
    return t.dispatchEvent(e);
  }, jt.prototype.focus = function(e) {
    p(
      this._fragmentFiber.child,
      !0,
      Ah,
      e,
      void 0,
      void 0
    );
  };
  function Ah(e, t) {
    return e.tag === 6 ? !1 : (e = Q(e), lb(e, t));
  }
  jt.prototype.focusLast = function(e) {
    var t = [];
    p(
      this._fragmentFiber.child,
      !0,
      Vr,
      t,
      void 0,
      void 0
    );
    for (var l = t.length - 1; 0 <= l && !Ah(t[l], e); l--) ;
  };
  function Vr(e, t) {
    return t.push(e), !1;
  }
  jt.prototype.blur = function() {
    var e = H(
      this._fragmentFiber
    );
    e !== null && (e = Q(e), e = Eu(e).activeElement, e !== null && p(
      this._fragmentFiber.child,
      !1,
      Q0,
      e,
      void 0,
      void 0
    ));
  };
  function Q0(e, t) {
    return e.tag === 6 ? !1 : (e = Q(e), e === t || e.contains(t) ? (t.blur(), !0) : !1);
  }
  jt.prototype.observeUsing = function(e) {
    this._observers === null && (this._observers = /* @__PURE__ */ new Set()), this._observers.add(e), p(
      this._fragmentFiber.child,
      !1,
      Z0,
      e,
      void 0,
      void 0
    );
  };
  function Z0(e, t) {
    return e.tag === 6 || (e = Q(e), t.observe(e)), !1;
  }
  jt.prototype.unobserveUsing = function(e) {
    var t = this._observers;
    if (t !== null && t.has(e)) {
      t.delete(e), p(
        this._fragmentFiber.child,
        !1,
        K0,
        e,
        void 0,
        void 0
      );
      for (var l = t = 0; l < el.length; l++) {
        var n = el[l];
        n.fragmentInstance === this && n.observer === e ? e.unobserve(n.instance) : el[t++] = n;
      }
      el.length = t;
    }
  };
  function K0(e, t) {
    return e.tag === 6 || (e = Q(e), t.unobserve(e)), !1;
  }
  var el = [], Xr = !1;
  function J0(e, t, l) {
    el.push({
      fragmentInstance: e,
      observer: t,
      instance: l
    }), Xr || (Xr = !0, nb(function() {
      Xr = !1;
      var n = el;
      el = [];
      for (var a = 0; a < n.length; a++) {
        var u = n[a];
        u.observer.unobserve(u.instance);
      }
    }));
  }
  jt.prototype.getClientRects = function() {
    var e = [];
    return p(
      this._fragmentFiber.child,
      !1,
      I0,
      e,
      void 0,
      void 0
    ), e;
  };
  function I0(e, t) {
    if (e.tag === 6) {
      e = e.stateNode;
      var l = e.ownerDocument.createRange();
      l.selectNodeContents(e), t.push.apply(t, l.getClientRects());
    } else
      e = Q(e), t.push.apply(t, e.getClientRects());
    return !1;
  }
  jt.prototype.getRootNode = function(e) {
    var t = H(
      this._fragmentFiber
    );
    return t === null ? this : Q(t).getRootNode(e);
  }, jt.prototype.compareDocumentPosition = function(e) {
    var t = H(
      this._fragmentFiber
    );
    if (t === null) return Node.DOCUMENT_POSITION_DISCONNECTED;
    var l = [];
    p(
      this._fragmentFiber.child,
      !1,
      Vr,
      l,
      void 0,
      void 0
    );
    var n = Q(t);
    if (l.length === 0) {
      if (l = n, I(this._fragmentFiber)) {
        e: {
          for (t = this._fragmentFiber.return; t !== null; ) {
            if (t.tag === 4) {
              t = t.stateNode.containerInfo;
              break e;
            }
            if (t.tag === 3 || t.tag === 5 || t.tag === 27)
              break;
            t = t.return;
          }
          t = null;
        }
        t != null && (l = t);
      }
      t = this._fragmentFiber;
      var a = n = l.compareDocumentPosition(e);
      return l === e ? a = Node.DOCUMENT_POSITION_CONTAINS : n & Node.DOCUMENT_POSITION_CONTAINED_BY && (l = $(t)[1], l === null ? a = Node.DOCUMENT_POSITION_PRECEDING : (e = Q(l).compareDocumentPosition(
        e
      ), a = e === 0 || e & Node.DOCUMENT_POSITION_FOLLOWING ? Node.DOCUMENT_POSITION_FOLLOWING : Node.DOCUMENT_POSITION_PRECEDING)), a |= Node.DOCUMENT_POSITION_IMPLEMENTATION_SPECIFIC;
    }
    t = Q(l[0]), a = Q(l[l.length - 1]);
    var u = I(this._fragmentFiber) ? t.parentElement : n;
    if (u == null)
      return Node.DOCUMENT_POSITION_DISCONNECTED;
    n = u.compareDocumentPosition(t) & Node.DOCUMENT_POSITION_CONTAINED_BY, u = u.compareDocumentPosition(a) & Node.DOCUMENT_POSITION_CONTAINED_BY;
    var o = t.compareDocumentPosition(e), s = a.compareDocumentPosition(e), h = o & Node.DOCUMENT_POSITION_CONTAINED_BY || s & Node.DOCUMENT_POSITION_CONTAINED_BY;
    return s = n && u && o & Node.DOCUMENT_POSITION_FOLLOWING && s & Node.DOCUMENT_POSITION_PRECEDING, t = n && t === e || u && a === e || h || s ? Node.DOCUMENT_POSITION_CONTAINED_BY : !n && t === e || !u && a === e ? Node.DOCUMENT_POSITION_IMPLEMENTATION_SPECIFIC : o, t & Node.DOCUMENT_POSITION_DISCONNECTED || t & Node.DOCUMENT_POSITION_IMPLEMENTATION_SPECIFIC || $0(
      t,
      this._fragmentFiber,
      l[0],
      l[l.length - 1],
      e
    ) ? t : Node.DOCUMENT_POSITION_IMPLEMENTATION_SPECIFIC;
  };
  function $0(e, t, l, n, a) {
    var u = mn(a);
    if (e & Node.DOCUMENT_POSITION_CONTAINED_BY) {
      if (l = !!u)
        e: {
          for (; u !== null; ) {
            if (u.tag === 7 && (u === t || u.alternate === t)) {
              l = !0;
              break e;
            }
            u = u.return;
          }
          l = !1;
        }
      return l;
    }
    if (e & Node.DOCUMENT_POSITION_CONTAINS) {
      if (u === null)
        return u = a.ownerDocument, a === u || a === u.documentElement || a === u.body;
      e: {
        for (u = t, t = H(t); u !== null; ) {
          if (!(u.tag !== 5 && u.tag !== 3 && u.tag !== 27 || u !== t && u.alternate !== t)) {
            u = !0;
            break e;
          }
          u = u.return;
        }
        u = !1;
      }
      return u;
    }
    return e & Node.DOCUMENT_POSITION_PRECEDING ? ((t = !!u) && !(t = u === l) && (t = De(
      l,
      u,
      Ee
    ), t === null ? t = !1 : (p(
      t,
      !0,
      ge,
      u,
      l
    ), u = se, se = null, t = u !== null)), t) : e & Node.DOCUMENT_POSITION_FOLLOWING ? ((t = !!u) && !(t = u === n) && (t = De(
      n,
      u,
      Ee
    ), t === null ? t = !1 : (p(
      t,
      !0,
      ze,
      u,
      n
    ), u = se, ee = se = null, t = u !== null)), t) : !1;
  }
  function Nh(e, t) {
    var l = e.ownerDocument.createRange();
    l.selectNodeContents(e), e = l.getBoundingClientRect(), window.scrollTo(
      window.scrollX + e.left,
      t ? window.scrollY + e.top : window.scrollY + e.bottom - window.innerHeight
    );
  }
  jt.prototype.scrollIntoView = function(e) {
    if (typeof e == "object") throw Error(r(566));
    var t = [];
    p(
      this._fragmentFiber.child,
      !1,
      Vr,
      t,
      void 0,
      void 0
    );
    var l = e !== !1;
    if (t.length === 0) {
      var n = $(
        this._fragmentFiber
      );
      if (n = l ? n[1] || n[0] || H(this._fragmentFiber) : n[0] || n[1], n === null) return;
      if (n.tag === 6) {
        e = Q(n), Nh(e, l);
        return;
      }
      if (n = Q(n), n.nodeType !== 9) {
        if (n.nodeType === 11) {
          l = "host" in n ? n.host : null, l !== null && l.scrollIntoView(e);
          return;
        }
        n.scrollIntoView(e);
      }
    }
    for (n = l ? t.length - 1 : 0; n !== (l ? -1 : t.length); ) {
      var a = t[n];
      a.tag === 6 ? (a = Q(a), Nh(a, l)) : Q(a).scrollIntoView(e), n += l ? -1 : 1;
    }
  };
  function F0(e, t) {
    return e = Q(e), wh(e, t), !1;
  }
  function wh(e, t) {
    e.reactFragments == null && (e.reactFragments = /* @__PURE__ */ new Set()), e.reactFragments.add(t);
  }
  function Oh(e, t) {
    var l = t._eventListeners;
    if (l !== null)
      for (var n = 0; n < l.length; n++) {
        var a = l[n];
        e.addEventListener(
          a.type,
          a.attachedListener,
          Ta(a.optionsOrUseCapture)
        );
      }
    e.nodeType !== 3 && (l = t._observers, l !== null && l.forEach(function(u) {
      for (var o = 0, s = 0; s < el.length; s++) {
        var h = el[s];
        (h.fragmentInstance !== t || h.observer !== u || h.instance !== e) && (el[o++] = h);
      }
      el.length = o, u.observe(e);
    }), wh(e, t));
  }
  function W0(e, t) {
    var l = t._eventListeners;
    if (l !== null)
      for (var n = 0; n < l.length; n++) {
        var a = l[n];
        e.removeEventListener(
          a.type,
          a.attachedListener,
          Ta(a.optionsOrUseCapture)
        );
      }
    e.nodeType !== 3 && (l = t._observers, l !== null && l.forEach(function(u) {
      typeof u.rootMargin == "string" ? J0(
        t,
        u,
        e
      ) : u.unobserve(e);
    }), e.reactFragments != null && e.reactFragments.delete(t));
  }
  function Qr(e) {
    var t = e.firstChild;
    for (t && t.nodeType === 10 && (t = t.nextSibling); t; ) {
      var l = t;
      switch (t = t.nextSibling, l.nodeName) {
        case "HTML":
        case "HEAD":
        case "BODY":
          Qr(l), Xu(l);
          continue;
        case "SCRIPT":
        case "STYLE":
          continue;
        case "LINK":
          if (l.rel.toLowerCase() === "stylesheet") continue;
      }
      e.removeChild(l);
    }
  }
  function P0(e, t, l, n) {
    for (; e.nodeType === 1; ) {
      var a = l;
      if (e.nodeName.toLowerCase() !== t.toLowerCase()) {
        if (!n && (e.nodeName !== "INPUT" || e.type !== "hidden"))
          break;
      } else if (n) {
        if (!e[La])
          switch (t) {
            case "meta":
              if (!e.hasAttribute("itemprop")) break;
              return e;
            case "link":
              if (u = e.getAttribute("rel"), u === "stylesheet" && e.hasAttribute("data-precedence"))
                break;
              if (u !== a.rel || e.getAttribute("href") !== (a.href == null || a.href === "" ? null : a.href) || e.getAttribute("crossorigin") !== (a.crossOrigin == null ? null : a.crossOrigin) || e.getAttribute("title") !== (a.title == null ? null : a.title))
                break;
              return e;
            case "style":
              if (e.hasAttribute("data-precedence")) break;
              return e;
            case "script":
              if (u = e.getAttribute("src"), (u !== (a.src == null ? null : a.src) || e.getAttribute("type") !== (a.type == null ? null : a.type) || e.getAttribute("crossorigin") !== (a.crossOrigin == null ? null : a.crossOrigin)) && u && e.hasAttribute("async") && !e.hasAttribute("itemprop"))
                break;
              return e;
            default:
              return e;
          }
      } else if (t === "input" && e.type === "hidden") {
        var u = a.name == null ? null : "" + a.name;
        if (a.type === "hidden" && e.getAttribute("name") === u)
          return e;
      } else return e;
      if (e = Qt(e.nextSibling), e === null) break;
    }
    return null;
  }
  function eb(e, t, l) {
    if (t === "") return null;
    for (; e.nodeType !== 3; )
      if ((e.nodeType !== 1 || e.nodeName !== "INPUT" || e.type !== "hidden") && !l || (e = Qt(e.nextSibling), e === null)) return null;
    return e;
  }
  function Rh(e, t) {
    for (; e.nodeType !== 8; )
      if ((e.nodeType !== 1 || e.nodeName !== "INPUT" || e.type !== "hidden") && !t || (e = Qt(e.nextSibling), e === null)) return null;
    return e;
  }
  function Zr(e) {
    return e.data === "$?" || e.data === "$~";
  }
  function Kr(e) {
    return e.data === "$!" || e.data === "$?" && e.ownerDocument.readyState !== "loading";
  }
  function tb(e, t) {
    var l = e.ownerDocument;
    if (e.data === "$~") e._reactRetry = t;
    else if (e.data !== "$?" || l.readyState !== "loading")
      t();
    else {
      var n = function() {
        t(), l.removeEventListener("DOMContentLoaded", n);
      };
      l.addEventListener("DOMContentLoaded", n), e._reactRetry = n;
    }
  }
  function Qt(e) {
    for (; e != null; e = e.nextSibling) {
      var t = e.nodeType;
      if (t === 1 || t === 3) break;
      if (t === 8) {
        if (t = e.data, t === "$" || t === "$!" || t === "$?" || t === "$~" || t === "&" || t === "F!" || t === "F")
          break;
        if (t === "/$" || t === "/&") return null;
      }
    }
    return e;
  }
  var Jr = null;
  function Uh(e) {
    e = e.nextSibling;
    for (var t = 0; e; ) {
      if (e.nodeType === 8) {
        var l = e.data;
        if (l === "/$" || l === "/&") {
          if (t === 0)
            return Qt(e.nextSibling);
          t--;
        } else
          l !== "$" && l !== "$!" && l !== "$?" && l !== "$~" && l !== "&" || t++;
      }
      e = e.nextSibling;
    }
    return null;
  }
  function Mh(e) {
    e = e.previousSibling;
    for (var t = 0; e; ) {
      if (e.nodeType === 8) {
        var l = e.data;
        if (l === "$" || l === "$!" || l === "$?" || l === "$~" || l === "&") {
          if (t === 0) return e;
          t--;
        } else l !== "/$" && l !== "/&" || t++;
      }
      e = e.previousSibling;
    }
    return null;
  }
  function lb(e, t) {
    function l() {
      n = !0;
    }
    if (e.ownerDocument.activeElement === e) return !0;
    var n = !1;
    try {
      e.ownerDocument.addEventListener("focus", l, !0), (e.focus || HTMLElement.prototype.focus).call(e, t);
    } finally {
      e.ownerDocument.removeEventListener("focus", l, !0);
    }
    return n;
  }
  function nb(e) {
    ph(function() {
      ph(function(t) {
        return e(t);
      });
    });
  }
  function Dh(e, t, l) {
    switch (t = Eu(l), e) {
      case "html":
        if (e = t.documentElement, !e) throw Error(r(452));
        return e;
      case "head":
        if (e = t.head, !e) throw Error(r(453));
        return e;
      case "body":
        if (e = t.body, !e) throw Error(r(454));
        return e;
      default:
        throw Error(r(451));
    }
  }
  function jh(e, t, l) {
    for (var n in l) {
      var a = l[n];
      l.hasOwnProperty(n) && a != null && Oe(e, t, n, null, U0, a);
    }
    l.dangerouslySetInnerHTML != null && (e.textContent = ""), e.onclick === nl && (e.onclick = null), Xu(e);
  }
  function Ir(e) {
    for (var t = e.attributes; t.length; )
      e.removeAttributeNode(t[0]);
    Xu(e);
  }
  var Zt = /* @__PURE__ */ new Map(), Hh = /* @__PURE__ */ new Set();
  function xu(e) {
    if (typeof e.getRootNode == "function") {
      var t = e.getRootNode();
      if (t.nodeType === 9 || t.nodeType === 11) return t;
    }
    return e.nodeType === 9 ? e : e.ownerDocument;
  }
  var wl = ne.d;
  ne.d = {
    f: ab,
    r: ub,
    D: ib,
    C: cb,
    L: ob,
    m: rb,
    X: fb,
    S: sb,
    M: db
  };
  function ab() {
    var e = wl.f(), t = Ki();
    return e || t;
  }
  function ub(e) {
    var t = Gn(e);
    t !== null && t.tag === 5 && t.type === "form" ? Bd(t) : wl.r(e);
  }
  var _a = typeof document > "u" ? null : document;
  function kh(e, t, l) {
    var n = _a;
    if (n && typeof t == "string" && t) {
      var a = Bt(t);
      a = 'link[rel="' + e + '"][href="' + a + '"]', typeof l == "string" && (a += '[crossorigin="' + l + '"]'), Hh.has(a) || (Hh.add(a), e = { rel: e, crossOrigin: l, href: t }, n.querySelector(a) === null && (t = n.createElement("link"), ft(t, "link", e), et(t), n.head.appendChild(t)));
    }
  }
  function ib(e) {
    wl.D(e), kh("dns-prefetch", e, null);
  }
  function cb(e, t) {
    wl.C(e, t), kh("preconnect", e, t);
  }
  function ob(e, t, l) {
    wl.L(e, t, l);
    var n = _a;
    if (n && e && t) {
      var a = 'link[rel="preload"][as="' + Bt(t) + '"]';
      t === "image" && l && l.imageSrcSet ? (a += '[imagesrcset="' + Bt(
        l.imageSrcSet
      ) + '"]', typeof l.imageSizes == "string" && (a += '[imagesizes="' + Bt(
        l.imageSizes
      ) + '"]')) : a += '[href="' + Bt(e) + '"]';
      var u = a;
      switch (t) {
        case "style":
          u = za(e);
          break;
        case "script":
          u = Ca(e);
      }
      if (!(Zt.has(u) || (e = le(
        {
          rel: "preload",
          href: t === "image" && l && l.imageSrcSet ? void 0 : e,
          as: t
        },
        l
      ), Zt.set(u, e), n.querySelector(a) !== null || t === "style" && n.querySelector(Tu(u)) || t === "script" && n.querySelector(_u(u))))) {
        var o = n.createElement("link");
        ft(o, "link", e), t === "style" && (o[Vu] = !0, o.onload = o.onerror = function() {
          Is(o);
        }), et(o), n.head.appendChild(o);
      }
    }
  }
  function rb(e, t) {
    wl.m(e, t);
    var l = _a;
    if (l && e) {
      var n = t && typeof t.as == "string" ? t.as : "script", a = 'link[rel="modulepreload"][as="' + Bt(n) + '"][href="' + Bt(e) + '"]', u = a;
      switch (n) {
        case "audioworklet":
        case "paintworklet":
        case "serviceworker":
        case "sharedworker":
        case "worker":
        case "script":
          u = Ca(e);
      }
      if (!Zt.has(u) && (e = le({ rel: "modulepreload", href: e }, t), Zt.set(u, e), l.querySelector(a) === null)) {
        switch (n) {
          case "audioworklet":
          case "paintworklet":
          case "serviceworker":
          case "sharedworker":
          case "worker":
          case "script":
            if (l.querySelector(_u(u)))
              return;
        }
        n = l.createElement("link"), ft(n, "link", e), et(n), l.head.appendChild(n);
      }
    }
  }
  function sb(e, t, l) {
    wl.S(e, t, l);
    var n = _a;
    if (n && e) {
      var a = Vn(n).hoistableStyles, u = za(e);
      t = t || "default";
      var o = a.get(u);
      if (!o) {
        var s = { loading: 0, preload: null };
        if (o = n.querySelector(
          Tu(u)
        ))
          s.loading = 5;
        else {
          e = le(
            { rel: "stylesheet", href: e, "data-precedence": t },
            l
          ), (l = Zt.get(u)) && $r(e, l);
          var h = o = n.createElement("link");
          et(h), ft(h, "link", e), h._p = new Promise(function(x, N) {
            h.onload = x, h.onerror = N;
          }), h.addEventListener("load", function() {
            s.loading |= 1;
          }), h.addEventListener("error", function() {
            s.loading |= 2;
          }), s.loading |= 4, ec(o, t, n);
        }
        o = {
          type: "stylesheet",
          instance: o,
          count: 1,
          state: s
        }, a.set(u, o);
      }
    }
  }
  function fb(e, t) {
    wl.X(e, t);
    var l = _a;
    if (l && e) {
      var n = Vn(l).hoistableScripts, a = Ca(e), u = n.get(a);
      u || (u = l.querySelector(_u(a)), u || (e = le({ src: e, async: !0 }, t), (t = Zt.get(a)) && Fr(e, t), u = l.createElement("script"), et(u), ft(u, "link", e), l.head.appendChild(u)), u = {
        type: "script",
        instance: u,
        count: 1,
        state: null
      }, n.set(a, u));
    }
  }
  function db(e, t) {
    wl.M(e, t);
    var l = _a;
    if (l && e) {
      var n = Vn(l).hoistableScripts, a = Ca(e), u = n.get(a);
      u || (u = l.querySelector(_u(a)), u || (e = le({ src: e, async: !0, type: "module" }, t), (t = Zt.get(a)) && Fr(e, t), u = l.createElement("script"), et(u), ft(u, "link", e), l.head.appendChild(u)), u = {
        type: "script",
        instance: u,
        count: 1,
        state: null
      }, n.set(a, u));
    }
  }
  function Bh(e, t, l, n) {
    var a = (a = Dl.current) ? xu(a) : null;
    if (!a) throw Error(r(446));
    switch (e) {
      case "meta":
      case "title":
        return null;
      case "style":
        return typeof l.precedence == "string" && typeof l.href == "string" ? (l = za(l.href), t = Vn(
          a
        ).hoistableStyles, n = t.get(l), n || (n = {
          type: "style",
          instance: null,
          count: 0,
          state: null
        }, t.set(l, n)), n) : { type: "void", instance: null, count: 0, state: null };
      case "link":
        if (l.rel === "stylesheet" && typeof l.href == "string" && typeof l.precedence == "string") {
          e = za(l.href);
          var u = Vn(
            a
          ).hoistableStyles, o = u.get(e);
          if (o || (a = a.ownerDocument || a, o = {
            type: "stylesheet",
            instance: null,
            count: 0,
            state: { loading: 0, preload: null }
          }, u.set(e, o), (u = a.querySelector(
            Tu(e)
          )) ? u._p || (o.instance = u, o.state.loading = 5) : (u = Zt.get(e), u || (u = {
            rel: "preload",
            as: "style",
            href: l.href,
            crossOrigin: l.crossOrigin,
            integrity: l.integrity,
            media: l.media,
            hrefLang: l.hrefLang,
            referrerPolicy: l.referrerPolicy
          }, Zt.set(e, u)), mb(
            a,
            e,
            u,
            o.state
          ))), t && n === null)
            throw Error(r(528, ""));
          return o;
        }
        if (t && n !== null)
          throw Error(r(529, ""));
        return null;
      case "script":
        return t = l.async, l = l.src, typeof l == "string" && t && typeof t != "function" && typeof t != "symbol" ? (l = Ca(l), t = Vn(
          a
        ).hoistableScripts, n = t.get(l), n || (n = {
          type: "script",
          instance: null,
          count: 0,
          state: null
        }, t.set(l, n)), n) : { type: "void", instance: null, count: 0, state: null };
      default:
        throw Error(r(444, e));
    }
  }
  function za(e) {
    return 'href="' + Bt(e) + '"';
  }
  function Tu(e) {
    return 'link[rel="stylesheet"][' + e + "]";
  }
  function Lh(e) {
    return le({}, e, {
      "data-precedence": e.precedence,
      precedence: null
    });
  }
  function mb(e, t, l, n) {
    if (t = e.querySelector(
      'link[rel="preload"][as="style"][' + t + "]"
    )) {
      if (t[Vu] !== !0) {
        n.loading = 1;
        return;
      }
    } else
      t = e.createElement("link"), t[Vu] = !0, t.onload = t.onerror = Is.bind(null, t), ft(t, "link", l), et(t), e.head.appendChild(t);
    n.preload = t, t.addEventListener("load", function() {
      return n.loading |= 1;
    }), t.addEventListener("error", function() {
      return n.loading |= 2;
    });
  }
  function Ca(e) {
    return '[src="' + Bt(e) + '"]';
  }
  function _u(e) {
    return "script[async]" + e;
  }
  function Yh(e, t, l) {
    if (t.count++, t.instance === null)
      switch (t.type) {
        case "style":
          var n = e.querySelector(
            'style[data-href~="' + Bt(l.href) + '"]'
          );
          if (n)
            return t.instance = n, et(n), n;
          var a = le({}, l, {
            "data-href": l.href,
            "data-precedence": l.precedence,
            href: null,
            precedence: null
          });
          return n = (e.ownerDocument || e).createElement(
            "style"
          ), et(n), ft(n, "style", a), ec(n, l.precedence, e), t.instance = n;
        case "stylesheet":
          a = za(l.href);
          var u = e.querySelector(
            Tu(a)
          );
          if (u)
            return t.state.loading |= 4, t.instance = u, et(u), u;
          n = Lh(l), (a = Zt.get(a)) && $r(n, a), u = (e.ownerDocument || e).createElement("link"), et(u);
          var o = u;
          return o._p = new Promise(function(s, h) {
            o.onload = s, o.onerror = h;
          }), ft(u, "link", n), t.state.loading |= 4, ec(u, l.precedence, e), t.instance = u;
        case "script":
          return u = Ca(l.src), (a = e.querySelector(
            _u(u)
          )) ? (t.instance = a, et(a), a) : (n = l, (a = Zt.get(u)) && (n = le({}, l), Fr(n, a)), e = e.ownerDocument || e, a = e.createElement("script"), et(a), ft(a, "link", n), e.head.appendChild(a), t.instance = a);
        case "void":
          return null;
        default:
          throw Error(r(443, t.type));
      }
    else
      t.type === "stylesheet" && (t.state.loading & 4) === 0 && (n = t.instance, t.state.loading |= 4, ec(n, l.precedence, e));
    return t.instance;
  }
  function ec(e, t, l) {
    for (var n = l.querySelectorAll(
      'link[rel="stylesheet"][data-precedence],style[data-precedence]'
    ), a = n.length ? n[n.length - 1] : null, u = a, o = 0; o < n.length; o++) {
      var s = n[o];
      if (s.dataset.precedence === t) u = s;
      else if (u !== a) break;
    }
    u ? u.parentNode.insertBefore(e, u.nextSibling) : (t = l.nodeType === 9 ? l.head : l, t.insertBefore(e, t.firstChild));
  }
  function $r(e, t) {
    e.crossOrigin == null && (e.crossOrigin = t.crossOrigin), e.referrerPolicy == null && (e.referrerPolicy = t.referrerPolicy), e.title == null && (e.title = t.title);
  }
  function Fr(e, t) {
    e.crossOrigin == null && (e.crossOrigin = t.crossOrigin), e.referrerPolicy == null && (e.referrerPolicy = t.referrerPolicy), e.integrity == null && (e.integrity = t.integrity);
  }
  var tc = null;
  function qh(e, t, l) {
    if (tc === null) {
      var n = /* @__PURE__ */ new Map(), a = tc = /* @__PURE__ */ new Map();
      a.set(l, n);
    } else
      a = tc, n = a.get(l), n || (n = /* @__PURE__ */ new Map(), a.set(l, n));
    if (n.has(e)) return n;
    for (n.set(e, null), l = l.getElementsByTagName(e), a = 0; a < l.length; a++) {
      var u = l[a];
      if (!(u[La] || u[it] || e === "link" && u.getAttribute("rel") === "stylesheet") && u.namespaceURI !== "http://www.w3.org/2000/svg") {
        var o = u.getAttribute(t) || "";
        o = e + o;
        var s = n.get(o);
        s ? s.push(u) : n.set(o, [u]);
      }
    }
    return n;
  }
  function Wr(e, t, l) {
    e = e.ownerDocument || e, e.head.insertBefore(
      l,
      t === "title" ? e.querySelector("head > title") : null
    );
  }
  function hb(e, t, l) {
    if (l === 1 || t.itemProp != null) return !1;
    switch (e) {
      case "meta":
      case "title":
        return !0;
      case "style":
        if (typeof t.precedence != "string" || typeof t.href != "string" || t.href === "")
          break;
        return !0;
      case "link":
        if (typeof t.rel != "string" || typeof t.href != "string" || t.href === "" || t.onLoad || t.onError)
          break;
        return t.rel === "stylesheet" ? (e = t.disabled, typeof t.precedence == "string" && e == null) : !0;
      case "script":
        if (t.async && typeof t.async != "function" && typeof t.async != "symbol" && !t.onLoad && !t.onError && t.src && typeof t.src == "string")
          return !0;
    }
    return !1;
  }
  function Gh(e, t) {
    return e === "img" && t.src != null && t.src !== "" && t.onLoad == null && t.loading !== "lazy";
  }
  function Vh(e) {
    return !(e.type === "stylesheet" && (e.state.loading & 3) === 0);
  }
  function Xh(e) {
    return (e.width || 100) * (e.height || 100) * (typeof devicePixelRatio == "number" ? devicePixelRatio : 1) * 0.25;
  }
  function Qh(e, t) {
    typeof t.decode == "function" && (e.imgCount++, t.complete || (e.imgBytes += Xh(t), e.suspenseyImages.push(t)), e = yb.bind(e), t.decode().then(e, e));
  }
  function vb(e, t, l, n) {
    if (l.type === "stylesheet" && (typeof n.media != "string" || matchMedia(n.media).matches !== !1) && (l.state.loading & 4) === 0) {
      if (l.instance === null) {
        var a = za(n.href), u = t.querySelector(
          Tu(a)
        );
        if (u) {
          t = u._p, t !== null && typeof t == "object" && typeof t.then == "function" && (e.count++, e = zu.bind(e), t.then(e, e)), l.state.loading |= 4, l.instance = u, et(u);
          return;
        }
        u = t.ownerDocument || t, n = Lh(n), (a = Zt.get(a)) && $r(n, a), u = u.createElement("link"), et(u);
        var o = u;
        o._p = new Promise(function(s, h) {
          o.onload = s, o.onerror = h;
        }), ft(u, "link", n), l.instance = u;
      }
      e.stylesheets === null && (e.stylesheets = /* @__PURE__ */ new Map()), e.stylesheets.set(l, t), (t = l.state.preload) && (l.state.loading & 3) === 0 && (e.count++, l = zu.bind(e), t.addEventListener("load", l), t.addEventListener("error", l));
    }
  }
  var lc = 0;
  function gb(e, t) {
    return e.stylesheets && e.count === 0 && ac(e, e.stylesheets), 0 < e.count || 0 < e.imgCount ? function(l) {
      var n = setTimeout(function() {
        if (e.stylesheets && ac(e, e.stylesheets), e.unsuspend) {
          var u = e.unsuspend;
          e.unsuspend = null, u();
        }
      }, 6e4 + t);
      0 < e.imgBytes && lc === 0 && (lc = 62500 * D0());
      var a = setTimeout(
        function() {
          if (e.waitingForImages = !1, e.count === 0 && (e.stylesheets && ac(e, e.stylesheets), e.unsuspend)) {
            var u = e.unsuspend;
            e.unsuspend = null, u();
          }
        },
        (e.imgBytes > lc ? 50 : 800) + t
      );
      return e.unsuspend = l, function() {
        e.unsuspend = null, clearTimeout(n), clearTimeout(a);
      };
    } : null;
  }
  function Zh(e) {
    if (e.count === 0 && (e.imgCount === 0 || !e.waitingForImages)) {
      if (e.stylesheets) ac(e, e.stylesheets);
      else if (e.unsuspend) {
        var t = e.unsuspend;
        e.unsuspend = null, t();
      }
    }
  }
  function zu() {
    this.count--, Zh(this);
  }
  function yb() {
    this.imgCount--, Zh(this);
  }
  var nc = null;
  function ac(e, t) {
    e.stylesheets = null, e.unsuspend !== null && (e.count++, nc = /* @__PURE__ */ new Map(), t.forEach(bb, e), nc = null, zu.call(e));
  }
  function bb(e, t) {
    if (!(t.state.loading & 4)) {
      var l = nc.get(e);
      if (l) var n = l.get(null);
      else {
        l = /* @__PURE__ */ new Map(), nc.set(e, l);
        for (var a = e.querySelectorAll(
          "link[data-precedence],style[data-precedence]"
        ), u = 0; u < a.length; u++) {
          var o = a[u];
          (o.nodeName === "LINK" || o.getAttribute("media") !== "not all") && (l.set(o.dataset.precedence, o), n = o);
        }
        n && l.set(null, n);
      }
      a = t.instance, o = a.getAttribute("data-precedence"), u = l.get(o) || n, u === n && l.set(null, a), l.set(o, a), this.count++, n = zu.bind(this), a.addEventListener("load", n), a.addEventListener("error", n), u ? u.parentNode.insertBefore(a, u.nextSibling) : (e = e.nodeType === 9 ? e.head : e, e.insertBefore(a, e.firstChild)), t.state.loading |= 4;
    }
  }
  var Aa = {
    $$typeof: Ae,
    Provider: null,
    Consumer: null,
    _currentValue: Le,
    _currentValue2: Le,
    _threadCount: 0
  };
  function pb(e, t, l, n, a, u, o, s, h) {
    this.tag = 1, this.containerInfo = e, this.pingCache = this.current = this.pendingChildren = null, this.timeoutHandle = -1, this.callbackNode = this.next = this.pendingContext = this.context = this.cancelPendingCommit = null, this.callbackPriority = 0, this.expirationTimes = Rc(-1), this.entangledLanes = this.shellSuspendCounter = this.errorRecoveryDisabledLanes = this.expiredLanes = this.warmLanes = this.pingedLanes = this.suspendedLanes = this.pendingLanes = 0, this.entanglements = Rc(0), this.hiddenUpdates = Rc(null), this.identifierPrefix = n, this.onUncaughtError = a, this.onCaughtError = u, this.onRecoverableError = o, this.pooledCache = null, this.pooledCacheLanes = 0, this.formState = h, this.transitionTypes = null, this.incompleteTransitions = /* @__PURE__ */ new Map();
  }
  function Kh(e, t, l, n, a, u, o, s, h, x, N, D) {
    return e = new pb(
      e,
      t,
      l,
      o,
      h,
      x,
      N,
      D,
      s
    ), t = 1, u === !0 && (t |= 24), u = St(3, null, null, t), e.current = u, u.stateNode = e, t = mo(), t.refCount++, e.pooledCache = t, t.refCount++, u.memoizedState = {
      element: n,
      isDehydrated: l,
      cache: t
    }, yo(u), e;
  }
  function Jh(e) {
    return e ? (e = Pn, e) : Pn;
  }
  function Ih(e, t, l, n, a, u) {
    a = Jh(a), n.context === null ? n.context = a : n.pendingContext = a, n = Ql(t), n.payload = { element: l }, u = u === void 0 ? null : u, u !== null && (n.callback = u), l = Zl(e, n, t), l !== null && (_t(l, e, t), lu(l, e, t));
  }
  function $h(e, t) {
    if (e = e.memoizedState, e !== null && e.dehydrated !== null) {
      var l = e.retryLane;
      e.retryLane = l !== 0 && l < t ? l : t;
    }
  }
  function Pr(e, t) {
    $h(e, t), (e = e.alternate) && $h(e, t);
  }
  function Fh(e) {
    if (e.tag === 13 || e.tag === 31) {
      var t = yn(e, 67108864);
      t !== null && _t(t, e, 67108864), Pr(e, 67108864);
    }
  }
  function Wh(e) {
    if (e.tag === 13 || e.tag === 31) {
      var t = Dt();
      t = Uc(t);
      var l = yn(e, t);
      l !== null && _t(l, e, t), Pr(e, t);
    }
  }
  var Na = !0;
  function Sb(e, t, l, n) {
    var a = J.T;
    J.T = null;
    var u = ne.p;
    try {
      ne.p = 2, es(e, t, l, n);
    } finally {
      ne.p = u, J.T = a;
    }
  }
  function Eb(e, t, l, n) {
    var a = J.T;
    J.T = null;
    var u = ne.p;
    try {
      ne.p = 8, es(e, t, l, n);
    } finally {
      ne.p = u, J.T = a;
    }
  }
  function es(e, t, l, n) {
    if (Na) {
      var a = ts(n);
      if (a === null)
        jr(
          e,
          t,
          n,
          uc,
          l
        ), ev(e, n);
      else if (Tb(
        a,
        e,
        t,
        l,
        n
      ))
        n.stopPropagation();
      else if (ev(e, n), t & 4 && -1 < xb.indexOf(e)) {
        for (; a !== null; ) {
          var u = Gn(a);
          if (u !== null)
            switch (u.tag) {
              case 3:
                if (u = u.stateNode, u.current.memoizedState.isDehydrated) {
                  var o = dn(u.pendingLanes);
                  if (o !== 0) {
                    var s = u;
                    for (s.pendingLanes |= 2, s.entangledLanes |= 2; o; ) {
                      var h = 1 << 31 - At(o);
                      s.entanglements[1] |= h, o &= ~h;
                    }
                    ml(u), (_e & 6) === 0 && (Xi = zt() + 500, bu(0));
                  }
                }
                break;
              case 31:
              case 13:
                s = yn(u, 2), s !== null && _t(s, u, 2), Ki(), Pr(u, 2);
            }
          if (u = ts(n), u === null && jr(
            e,
            t,
            n,
            uc,
            l
          ), u === a) break;
          a = u;
        }
        a !== null && n.stopPropagation();
      } else
        jr(
          e,
          t,
          n,
          null,
          l
        );
    }
  }
  function ts(e) {
    return e = Lc(e), ls(e);
  }
  var uc = null;
  function ls(e) {
    if (uc = null, e = mn(e), e !== null) {
      var t = T(e);
      if (t === null) e = null;
      else {
        var l = t.tag;
        if (l === 13) {
          if (e = C(t), e !== null) return e;
          e = null;
        } else if (l === 31) {
          if (e = R(t), e !== null) return e;
          e = null;
        } else if (l === 3) {
          if (t.stateNode.current.memoizedState.isDehydrated)
            return t.tag === 3 ? t.stateNode.containerInfo : null;
          e = null;
        } else t !== e && (e = null);
      }
    }
    return uc = e, null;
  }
  function Ph(e) {
    switch (e) {
      case "beforetoggle":
      case "cancel":
      case "click":
      case "close":
      case "contextmenu":
      case "copy":
      case "cut":
      case "auxclick":
      case "dblclick":
      case "dragend":
      case "dragstart":
      case "drop":
      case "focusin":
      case "focusout":
      case "input":
      case "invalid":
      case "keydown":
      case "keypress":
      case "keyup":
      case "mousedown":
      case "mouseup":
      case "paste":
      case "pause":
      case "play":
      case "pointercancel":
      case "pointerdown":
      case "pointerup":
      case "ratechange":
      case "reset":
      case "seeked":
      case "submit":
      case "toggle":
      case "touchcancel":
      case "touchend":
      case "touchstart":
      case "volumechange":
      case "change":
      case "selectionchange":
      case "textInput":
      case "compositionstart":
      case "compositionend":
      case "compositionupdate":
      case "beforeblur":
      case "afterblur":
      case "beforeinput":
      case "blur":
      case "fullscreenchange":
      case "fullscreenerror":
      case "focus":
      case "hashchange":
      case "popstate":
      case "select":
      case "selectstart":
        return 2;
      case "drag":
      case "dragenter":
      case "dragexit":
      case "dragleave":
      case "dragover":
      case "mousemove":
      case "mouseout":
      case "mouseover":
      case "pointermove":
      case "pointerout":
      case "pointerover":
      case "resize":
      case "scroll":
      case "touchmove":
      case "wheel":
      case "mouseenter":
      case "mouseleave":
      case "pointerenter":
      case "pointerleave":
        return 8;
      case "message":
        switch (Dg()) {
          case ks:
            return 2;
          case Bs:
            return 8;
          case Bu:
          case jg:
            return 32;
          case Ls:
            return 268435456;
          default:
            return 32;
        }
      default:
        return 32;
    }
  }
  var ns = !1, an = null, un = null, cn = null, Cu = /* @__PURE__ */ new Map(), Au = /* @__PURE__ */ new Map(), on = [], xb = "mousedown mouseup touchcancel touchend touchstart auxclick dblclick pointercancel pointerdown pointerup dragend dragstart drop compositionend compositionstart keydown keypress keyup input textInput copy cut paste click change contextmenu reset".split(
    " "
  );
  function ev(e, t) {
    switch (e) {
      case "focusin":
      case "focusout":
        an = null;
        break;
      case "dragenter":
      case "dragleave":
        un = null;
        break;
      case "mouseover":
      case "mouseout":
        cn = null;
        break;
      case "pointerover":
      case "pointerout":
        Cu.delete(t.pointerId);
        break;
      case "gotpointercapture":
      case "lostpointercapture":
        Au.delete(t.pointerId);
    }
  }
  function Nu(e, t, l, n, a, u) {
    return e === null || e.nativeEvent !== u ? (e = {
      blockedOn: t,
      domEventName: l,
      eventSystemFlags: n,
      nativeEvent: u,
      targetContainers: [a]
    }, t !== null && (t = Gn(t), t !== null && Fh(t)), e) : (e.eventSystemFlags |= n, t = e.targetContainers, a !== null && t.indexOf(a) === -1 && t.push(a), e);
  }
  function Tb(e, t, l, n, a) {
    switch (t) {
      case "focusin":
        return an = Nu(
          an,
          e,
          t,
          l,
          n,
          a
        ), !0;
      case "dragenter":
        return un = Nu(
          un,
          e,
          t,
          l,
          n,
          a
        ), !0;
      case "mouseover":
        return cn = Nu(
          cn,
          e,
          t,
          l,
          n,
          a
        ), !0;
      case "pointerover":
        var u = a.pointerId;
        return Cu.set(
          u,
          Nu(
            Cu.get(u) || null,
            e,
            t,
            l,
            n,
            a
          )
        ), !0;
      case "gotpointercapture":
        return u = a.pointerId, Au.set(
          u,
          Nu(
            Au.get(u) || null,
            e,
            t,
            l,
            n,
            a
          )
        ), !0;
    }
    return !1;
  }
  function tv(e) {
    var t = mn(e.target);
    if (t !== null) {
      var l = T(t);
      if (l !== null) {
        if (t = l.tag, t === 13) {
          if (t = C(l), t !== null) {
            e.blockedOn = t, Zs(e.priority, function() {
              Wh(l);
            });
            return;
          }
        } else if (t === 31) {
          if (t = R(l), t !== null) {
            e.blockedOn = t, Zs(e.priority, function() {
              Wh(l);
            });
            return;
          }
        } else if (t === 3 && l.stateNode.current.memoizedState.isDehydrated) {
          e.blockedOn = l.tag === 3 ? l.stateNode.containerInfo : null;
          return;
        }
      }
    }
    e.blockedOn = null;
  }
  function ic(e) {
    if (e.blockedOn !== null) return !1;
    for (var t = e.targetContainers; 0 < t.length; ) {
      var l = ts(e.nativeEvent);
      if (l === null) {
        l = e.nativeEvent;
        var n = new l.constructor(
          l.type,
          l
        );
        Bc = n, l.target.dispatchEvent(n), Bc = null;
      } else
        return t = Gn(l), t !== null && Fh(t), e.blockedOn = l, !1;
      t.shift();
    }
    return !0;
  }
  function lv(e, t, l) {
    ic(e) && l.delete(t);
  }
  function _b() {
    ns = !1, an !== null && ic(an) && (an = null), un !== null && ic(un) && (un = null), cn !== null && ic(cn) && (cn = null), Cu.forEach(lv), Au.forEach(lv);
  }
  function cc(e, t) {
    e.blockedOn === t && (e.blockedOn = null, ns || (ns = !0, c.unstable_scheduleCallback(
      c.unstable_NormalPriority,
      _b
    )));
  }
  var oc = null;
  function nv(e) {
    oc !== e && (oc = e, c.unstable_scheduleCallback(
      c.unstable_NormalPriority,
      function() {
        oc === e && (oc = null);
        for (var t = 0; t < e.length; t += 3) {
          var l = e[t], n = e[t + 1], a = e[t + 2];
          if (typeof n != "function") {
            if (ls(n || l) === null)
              continue;
            break;
          }
          var u = Gn(l);
          u !== null && (e.splice(t, 3), t -= 3, Bo(
            u,
            {
              pending: !0,
              data: a,
              method: l.method,
              action: n
            },
            n,
            a
          ));
        }
      }
    ));
  }
  function wa(e) {
    function t(h) {
      return cc(h, e);
    }
    an !== null && cc(an, e), un !== null && cc(un, e), cn !== null && cc(cn, e), Cu.forEach(t), Au.forEach(t);
    for (var l = 0; l < on.length; l++) {
      var n = on[l];
      n.blockedOn === e && (n.blockedOn = null);
    }
    for (; 0 < on.length && (l = on[0], l.blockedOn === null); )
      tv(l), l.blockedOn === null && on.shift();
    if (l = (e.ownerDocument || e).$$reactFormReplay, l != null)
      for (n = 0; n < l.length; n += 3) {
        var a = l[n], u = l[n + 1], o = a[pt] || null;
        if (typeof u == "function")
          o || nv(l);
        else if (o) {
          var s = null;
          if (u && u.hasAttribute("formAction")) {
            if (a = u, o = u[pt] || null)
              s = o.formAction;
            else if (ls(a) !== null) continue;
          } else s = o.action;
          typeof s == "function" ? l[n + 1] = s : (l.splice(n, 3), n -= 3), nv(l);
        }
      }
  }
  function av() {
    function e(u) {
      u.canIntercept && u.info === "react-transition" && u.intercept({
        handler: function() {
          return new Promise(function(o) {
            return a = o;
          });
        },
        focusReset: "manual",
        scroll: "manual"
      });
    }
    function t() {
      a !== null && (a(), a = null), n || setTimeout(l, 20);
    }
    function l() {
      if (!n && !navigation.transition) {
        var u = navigation.currentEntry;
        u && u.url != null && navigation.navigate(u.url, {
          state: u.getState(),
          info: "react-transition",
          history: "replace"
        });
      }
    }
    if (typeof navigation == "object") {
      var n = !1, a = null;
      return navigation.addEventListener("navigate", e), navigation.addEventListener("navigatesuccess", t), navigation.addEventListener("navigateerror", t), setTimeout(l, 100), function() {
        n = !0, navigation.removeEventListener("navigate", e), navigation.removeEventListener("navigatesuccess", t), navigation.removeEventListener("navigateerror", t), a !== null && (a(), a = null);
      };
    }
  }
  function as(e) {
    this._internalRoot = e;
  }
  rc.prototype.render = as.prototype.render = function(e) {
    var t = this._internalRoot;
    if (t === null) throw Error(r(409));
    var l = t.current, n = Dt();
    Ih(l, n, e, t, null, null);
  }, rc.prototype.unmount = as.prototype.unmount = function() {
    var e = this._internalRoot;
    if (e !== null) {
      this._internalRoot = null;
      var t = e.containerInfo;
      Ih(e.current, 2, null, e, null, null), Ki(), t[qn] = null;
    }
  };
  function rc(e) {
    this._internalRoot = e;
  }
  rc.prototype.unstable_scheduleHydration = function(e) {
    if (e) {
      var t = Qs();
      e = { blockedOn: null, target: e, priority: t };
      for (var l = 0; l < on.length && t !== 0 && t < on[l].priority; l++) ;
      on.splice(l, 0, e), l === 0 && tv(e);
    }
  };
  var uv = i.version;
  if (uv !== "19.3.1")
    throw Error(
      r(
        527,
        uv,
        "19.3.1"
      )
    );
  ne.findDOMNode = function(e) {
    var t = e._reactInternals;
    if (t === void 0)
      throw typeof e.render == "function" ? Error(r(188)) : (e = Object.keys(e).join(","), Error(r(268, e)));
    return e = O(t), e = e !== null ? U(e) : null, e = e === null ? null : e.stateNode, e;
  };
  var zb = {
    bundleType: 0,
    version: "19.3.1",
    rendererPackageName: "react-dom",
    currentDispatcherRef: J,
    reconcilerVersion: "19.3.1"
  };
  if (typeof __REACT_DEVTOOLS_GLOBAL_HOOK__ < "u") {
    var sc = __REACT_DEVTOOLS_GLOBAL_HOOK__;
    if (!sc.isDisabled && sc.supportsFiber)
      try {
        Ha = sc.inject(
          zb
        ), Ct = sc;
      } catch {
      }
  }
  return Ou.createRoot = function(e, t) {
    if (!b(e)) throw Error(r(299));
    var l = !1, n = "", a = Jd, u = Id, o = $d;
    return t != null && (t.unstable_strictMode === !0 && (l = !0), t.identifierPrefix !== void 0 && (n = t.identifierPrefix), t.onUncaughtError !== void 0 && (a = t.onUncaughtError), t.onCaughtError !== void 0 && (u = t.onCaughtError), t.onRecoverableError !== void 0 && (o = t.onRecoverableError)), t = Kh(
      e,
      1,
      !1,
      null,
      null,
      l,
      n,
      null,
      a,
      u,
      o,
      av
    ), e[qn] = t.current, Dr(e), new as(t);
  }, Ou.hydrateRoot = function(e, t, l) {
    if (!b(e)) throw Error(r(299));
    var n = !1, a = "", u = Jd, o = Id, s = $d, h = null;
    return l != null && (l.unstable_strictMode === !0 && (n = !0), l.identifierPrefix !== void 0 && (a = l.identifierPrefix), l.onUncaughtError !== void 0 && (u = l.onUncaughtError), l.onCaughtError !== void 0 && (o = l.onCaughtError), l.onRecoverableError !== void 0 && (s = l.onRecoverableError), l.formState !== void 0 && (h = l.formState)), t = Kh(
      e,
      1,
      !0,
      t,
      l ?? null,
      n,
      a,
      h,
      u,
      o,
      s,
      av
    ), t.context = Jh(null), l = t.current, n = Dt(), n = Uc(n), a = Ql(n), a.callback = null, Zl(l, a, n), l = n, t.current.lanes = l, Ba(t, l), ml(t), e[qn] = t.current, Dr(e), new rc(t);
  }, Ou.version = "19.3.1", Ou;
}
var vv;
function kb() {
  if (vv) return cs.exports;
  vv = 1;
  function c() {
    if (!(typeof __REACT_DEVTOOLS_GLOBAL_HOOK__ > "u" || typeof __REACT_DEVTOOLS_GLOBAL_HOOK__.checkDCE != "function"))
      try {
        __REACT_DEVTOOLS_GLOBAL_HOOK__.checkDCE(c);
      } catch (i) {
        console.error(i);
      }
  }
  return c(), cs.exports = Hb(), cs.exports;
}
var Bb = kb();
const Lb = (c) => (c.match(/\d+[xX]\d+|[A-Z]?[a-z]+|[A-Z]|\d+/g) ?? []).join("-").toLowerCase();
function Yb(c, i, f = []) {
  if (i == null)
    throw new Error("[lucide]: iconNode is required when icon name is used");
  return {
    name: Lb(c),
    size: 24,
    node: i,
    ...f.length > 0 ? { aliases: f } : {}
  };
}
const qb = (c) => {
  let i = "", f = !1;
  for (const r of c) {
    if (r === "-" || r === "_" || r <= " ") {
      f = i.length > 0;
      continue;
    }
    i.length === 0 ? i += r.toLowerCase() : i += f ? r.toUpperCase() : r, f = !1;
  }
  return i;
}, Gb = (c) => {
  const i = qb(c);
  return i.charAt(0).toUpperCase() + i.slice(1);
}, ys = (...c) => {
  const i = /* @__PURE__ */ new Set();
  for (const f of c)
    if (typeof f == "string")
      for (const r of f.split(/\s+/))
        r && i.add(r);
  return [...i].join(" ");
}, Oa = {
  xmlns: "http://www.w3.org/2000/svg",
  width: 24,
  height: 24,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  "stroke-width": 2,
  "stroke-linecap": "round",
  "stroke-linejoin": "round"
};
function fs(c) {
  return c != null;
}
function Vb(c, i = {}) {
  const f = i.attributeNames ?? {}, r = (H) => f[H] ?? H, b = c.size ?? c.width ?? Oa.width, T = c.size ?? c.height ?? Oa.height, C = c.aliases?.filter((H) => typeof H == "string" && H.trim() !== "").map((H) => `lucide-${H}`) ?? [], R = [...c.name ? [`lucide-${c.name}`] : [], ...C], j = i.className?.split(" ").filter(Boolean) ?? [], O = i.includeDefaultClasses === !1 ? ys(...j) : ys("lucide", ...R, ...j);
  let U = i.strokeWidth ?? Oa["stroke-width"];
  if (i.absoluteStrokeWidth) {
    const H = Number(U) * Number(c.size ?? c.width ?? Oa.width) / Number(i.size ?? i.width ?? Oa.width);
    Number.isFinite(H) && (U = H);
  }
  return [
    "svg",
    {
      ...Object.entries(Oa).reduce((H, [I, $]) => (H[r(I)] = $, H), {}),
      ..."color" in i && i.color && {
        [r("stroke")]: i.color
      },
      ..."size" in i && fs(i.size) && {
        [r("width")]: i.size,
        [r("height")]: i.size
      },
      ..."width" in i && fs(i.width) && {
        [r("width")]: i.width
      },
      ..."height" in i && fs(i.height) && {
        [r("height")]: i.height
      },
      [r("stroke-width")]: U,
      ...O && {
        [r("class")]: O
      },
      [r("viewBox")]: `0 0 ${b} ${T}`,
      ...i.hasA11yProp === !1 ? {
        [r("aria-hidden")]: "true"
      } : {},
      ..."attributes" in i && i.attributes
    },
    c.node.map((H) => {
      const [I, $, re] = H, Q = i.nonScalingStroke ? { [r("vector-effect")]: "non-scaling-stroke", ...$ } : $;
      return re ? [I, Q, re] : [I, Q];
    })
  ];
}
function Xb(c, i = {}) {
  return Vb(c, {
    ...i,
    attributeNames: {
      ...i.attributeNames,
      class: "className",
      "stroke-width": "strokeWidth",
      "stroke-linecap": "strokeLinecap",
      "stroke-linejoin": "strokeLinejoin",
      "vector-effect": "vectorEffect"
    }
  });
}
const Qb = (c) => {
  if (c == null || typeof c != "object")
    return !1;
  for (const i in c)
    if (Object.prototype.hasOwnProperty.call(c, i) && (i.startsWith("aria-") || i === "role" || i === "title") && c[i] != null)
      return !0;
  return !1;
}, Zb = L.createContext({}), Kb = () => L.useContext(Zb), Jb = L.forwardRef(
  ({
    color: c,
    size: i,
    width: f,
    height: r,
    strokeWidth: b,
    absoluteStrokeWidth: T,
    nonScalingStroke: C,
    className: R = "",
    children: j,
    iconNode: O = [],
    icon: U = {
      node: O,
      aliases: [],
      size: 24
    },
    ...p
  }, H) => {
    const {
      size: I = 24,
      strokeWidth: $ = 2,
      absoluteStrokeWidth: re = !1,
      nonScalingStroke: Q = !1,
      color: se = "currentColor",
      className: ee = ""
    } = Kb() ?? {}, ge = !!j || Qb(p), [ze, Ee, De = []] = Xb(U, {
      color: c ?? se,
      width: f ?? i ?? I,
      height: r ?? i ?? I,
      strokeWidth: b ?? $,
      absoluteStrokeWidth: T ?? re,
      nonScalingStroke: C ?? Q,
      className: ys(ee, R),
      hasA11yProp: ge,
      attributes: p
    });
    return L.createElement(
      ze,
      {
        ref: H,
        ...Ee
      },
      [
        ...De.map(([le, k]) => L.createElement(le, k)),
        ...Array.isArray(j) ? j : [j]
      ]
    );
  }
);
function Bn(c, i = [], f = []) {
  const r = typeof c == "string" ? Yb(c, i, f) : c, b = L.forwardRef(
    ({ className: T, ...C }, R) => L.createElement(Jb, {
      ref: R,
      icon: r,
      className: T,
      ...C
    })
  );
  return r.name && (b.displayName = Gb(r.name)), b;
}
const wv = {
  name: "arrow-left",
  size: 24,
  node: [
    ["path", { d: "m12 19-7-7 7-7", key: "1l729n" }],
    ["path", { d: "M19 12H5", key: "x3x0zl" }]
  ]
};
wv.node;
const Ib = Bn(wv), Ov = {
  name: "check",
  size: 24,
  node: [["path", { d: "M20 6 9 17l-5-5", key: "1gmf2c" }]]
};
Ov.node;
const $b = Bn(Ov), Rv = {
  name: "key-round",
  size: 24,
  node: [
    [
      "path",
      {
        d: "M2.586 17.414A2 2 0 0 0 2 18.828V21a1 1 0 0 0 1 1h3a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h1a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h.172a2 2 0 0 0 1.414-.586l.814-.814a6.5 6.5 0 1 0-4-4z",
        key: "1s6t7t"
      }
    ],
    ["circle", { cx: "16.5", cy: "7.5", r: ".5", fill: "currentColor", key: "w0ekpg" }]
  ]
};
Rv.node;
const Fb = Bn(Rv), Uv = {
  name: "log-out",
  size: 24,
  node: [
    ["path", { d: "m16 17 5-5-5-5", key: "1bji2h" }],
    ["path", { d: "M21 12H9", key: "dn1m92" }],
    ["path", { d: "M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4", key: "1uf3rs" }]
  ]
};
Uv.node;
const Wb = Bn(Uv), Mv = {
  name: "monitor",
  size: 24,
  node: [
    ["rect", { width: "20", height: "14", x: "2", y: "3", rx: "2", key: "48i651" }],
    ["line", { x1: "8", x2: "16", y1: "21", y2: "21", key: "1svkeh" }],
    ["line", { x1: "12", x2: "12", y1: "17", y2: "21", key: "vw1qmm" }]
  ]
};
Mv.node;
const Dv = Bn(Mv), jv = {
  name: "shield-check",
  size: 24,
  node: [
    [
      "path",
      {
        d: "M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z",
        key: "oel41y"
      }
    ],
    ["path", { d: "m9 12 2 2 4-4", key: "dzmm74" }]
  ]
};
jv.node;
const Pb = Bn(jv), Hv = {
  name: "user-round",
  size: 24,
  node: [
    ["circle", { cx: "12", cy: "8", r: "5", key: "1hypcn" }],
    ["path", { d: "M20 21a8 8 0 0 0-16 0", key: "rfgkzh" }]
  ],
  aliases: ["user-2"]
};
Hv.node;
const ep = Bn(Hv);
function kv(c) {
  var i, f, r = "";
  if (typeof c == "string" || typeof c == "number") r += c;
  else if (typeof c == "object") if (Array.isArray(c)) {
    var b = c.length;
    for (i = 0; i < b; i++) c[i] && (f = kv(c[i])) && (r && (r += " "), r += f);
  } else for (f in c) c[f] && (r && (r += " "), r += f);
  return r;
}
function Bv() {
  for (var c, i, f = 0, r = "", b = arguments.length; f < b; f++) (c = arguments[f]) && (i = kv(c)) && (r && (r += " "), r += i);
  return r;
}
const tp = (c, i) => {
  const f = new Array(c.length + i.length);
  for (let r = 0; r < c.length; r++)
    f[r] = c[r];
  for (let r = 0; r < i.length; r++)
    f[c.length + r] = i[r];
  return f;
}, lp = (c, i) => ({
  classGroupId: c,
  validator: i
}), Lv = (c = /* @__PURE__ */ new Map(), i = null, f) => ({
  nextPart: c,
  validators: i,
  classGroupId: f
}), gc = "-", gv = [], np = "arbitrary..", ap = (c) => {
  const i = ip(c), {
    conflictingClassGroups: f,
    conflictingClassGroupModifiers: r
  } = c;
  return {
    getClassGroupId: (C) => {
      if (C.startsWith("[") && C.endsWith("]"))
        return up(C);
      const R = C.split(gc), j = R[0] === "" && R.length > 1 ? 1 : 0;
      return Yv(R, j, i);
    },
    getConflictingClassGroupIds: (C, R) => {
      if (R) {
        const j = r[C], O = f[C];
        return j ? O ? tp(O, j) : j : O || gv;
      }
      return f[C] || gv;
    }
  };
}, Yv = (c, i, f) => {
  if (c.length - i === 0)
    return f.classGroupId;
  const b = c[i], T = f.nextPart.get(b);
  if (T) {
    const O = Yv(c, i + 1, T);
    if (O) return O;
  }
  const C = f.validators;
  if (C === null)
    return;
  const R = i === 0 ? c.join(gc) : c.slice(i).join(gc), j = C.length;
  for (let O = 0; O < j; O++) {
    const U = C[O];
    if (U.validator(R))
      return U.classGroupId;
  }
}, up = (c) => c.slice(1, -1).indexOf(":") === -1 ? void 0 : (() => {
  const i = c.slice(1, -1), f = i.indexOf(":"), r = i.slice(0, f);
  return r ? np + r : void 0;
})(), ip = (c) => {
  const {
    theme: i,
    classGroups: f
  } = c;
  return cp(f, i);
}, cp = (c, i) => {
  const f = Lv();
  for (const r in c) {
    const b = c[r];
    Ts(b, f, r, i);
  }
  return f;
}, Ts = (c, i, f, r) => {
  const b = c.length;
  for (let T = 0; T < b; T++) {
    const C = c[T];
    op(C, i, f, r);
  }
}, op = (c, i, f, r) => {
  if (typeof c == "string") {
    rp(c, i, f);
    return;
  }
  if (typeof c == "function") {
    sp(c, i, f, r);
    return;
  }
  fp(c, i, f, r);
}, rp = (c, i, f) => {
  const r = c === "" ? i : qv(i, c);
  r.classGroupId = f;
}, sp = (c, i, f, r) => {
  if (dp(c)) {
    Ts(c(r), i, f, r);
    return;
  }
  i.validators === null && (i.validators = []), i.validators.push(lp(f, c));
}, fp = (c, i, f, r) => {
  const b = Object.entries(c), T = b.length;
  for (let C = 0; C < T; C++) {
    const [R, j] = b[C];
    Ts(j, qv(i, R), f, r);
  }
}, qv = (c, i) => {
  let f = c;
  const r = i.split(gc), b = r.length;
  for (let T = 0; T < b; T++) {
    const C = r[T];
    let R = f.nextPart.get(C);
    R || (R = Lv(), f.nextPart.set(C, R)), f = R;
  }
  return f;
}, dp = (c) => "isThemeGetter" in c && c.isThemeGetter === !0, mp = (c) => {
  if (c < 1)
    return {
      get: () => {
      },
      set: () => {
      }
    };
  let i = 0, f = /* @__PURE__ */ Object.create(null), r = /* @__PURE__ */ Object.create(null);
  const b = (T, C) => {
    f[T] = C, i++, i > c && (i = 0, r = f, f = /* @__PURE__ */ Object.create(null));
  };
  return {
    get(T) {
      let C = f[T];
      if (C !== void 0)
        return C;
      if ((C = r[T]) !== void 0)
        return b(T, C), C;
    },
    set(T, C) {
      T in f ? f[T] = C : b(T, C);
    }
  };
}, Ru = "!", yv = ":", hp = [], bv = (c, i, f, r, b) => ({
  modifiers: c,
  hasImportantModifier: i,
  baseClassName: f,
  maybePostfixModifierPosition: r,
  isExternal: b
}), vp = (c) => {
  const {
    prefix: i,
    experimentalParseClassName: f
  } = c;
  let r = (b) => {
    const T = [];
    let C = 0, R = 0, j = 0, O;
    const U = b.length;
    for (let Q = 0; Q < U; Q++) {
      const se = b[Q];
      if (C === 0 && R === 0) {
        if (se === yv) {
          T.push(b.slice(j, Q)), j = Q + 1;
          continue;
        }
        if (se === "/") {
          O = Q;
          continue;
        }
      }
      if (se === "[") C++;
      else if (se === "]") C--;
      else if (se === "(") R++;
      else if (se === ")") R--;
      else if (se === "\\") Q++;
      else if (se === '"' || se === "'")
        for (; ++Q < U; ) {
          const ee = b[Q];
          if (ee === "\\") Q++;
          else if (ee === se) break;
        }
    }
    const p = T.length === 0 ? b : b.slice(j);
    let H = p, I = !1;
    p.endsWith(Ru) ? (H = p.slice(0, -1), I = !0) : (
      /**
       * In Tailwind CSS v3 the important modifier was at the start of the base class name. This is still supported for legacy reasons.
       * @see https://github.com/dcastil/tailwind-merge/issues/513#issuecomment-2614029864
       */
      p.startsWith(Ru) && (H = p.slice(1), I = !0)
    );
    const $ = I && p.startsWith(Ru) ? Ru.length : 0, re = O && O > j ? O - j - $ : void 0;
    return bv(T, I, H, re);
  };
  if (i) {
    const b = i + yv, T = r;
    r = (C) => C.startsWith(b) ? T(C.slice(b.length)) : bv(hp, !1, C, void 0, !0);
  }
  if (f) {
    const b = r;
    r = (T) => f({
      className: T,
      parseClassName: b
    });
  }
  return r;
}, gp = (c) => {
  const i = /* @__PURE__ */ new Map();
  return c.orderSensitiveModifiers.forEach((f, r) => {
    i.set(f, 1e6 + r);
  }), (f) => {
    const r = [];
    let b = [];
    for (let T = 0; T < f.length; T++) {
      const C = f[T], R = C[0] === "[", j = i.has(C);
      R || j ? (b.length > 0 && (b.sort(), r.push(...b), b = []), r.push(C)) : b.push(C);
    }
    return b.length > 0 && (b.sort(), r.push(...b)), r;
  };
}, yp = (c) => ({
  cache: mp(c.cacheSize),
  parseClassName: vp(c),
  sortModifiers: gp(c),
  postfixLookupClassGroupIds: bp(c),
  ...ap(c)
}), bp = (c) => {
  const i = /* @__PURE__ */ Object.create(null), f = c.postfixLookupClassGroups;
  if (f)
    for (let r = 0; r < f.length; r++)
      i[f[r]] = !0;
  return i;
}, pp = /\s+/, Sp = (c, i) => {
  const {
    parseClassName: f,
    getClassGroupId: r,
    getConflictingClassGroupIds: b,
    sortModifiers: T,
    postfixLookupClassGroupIds: C
  } = i, R = [], j = c.trim().split(pp);
  let O = "";
  for (let U = j.length - 1; U >= 0; U -= 1) {
    const p = j[U], {
      isExternal: H,
      modifiers: I,
      hasImportantModifier: $,
      baseClassName: re,
      maybePostfixModifierPosition: Q
    } = f(p);
    if (H) {
      O = p + (O.length > 0 ? " " + O : O);
      continue;
    }
    let se = !!Q, ee;
    if (se) {
      const le = re.substring(0, Q);
      ee = r(le);
      const k = ee && C[ee] ? r(re) : void 0;
      k && k !== ee && (ee = k, se = !1);
    } else
      ee = r(re);
    if (!ee) {
      if (!se) {
        O = p + (O.length > 0 ? " " + O : O);
        continue;
      }
      if (ee = r(re), !ee) {
        O = p + (O.length > 0 ? " " + O : O);
        continue;
      }
      se = !1;
    }
    const ge = I.length === 0 ? "" : I.length === 1 ? I[0] : T(I).join(":"), ze = $ ? ge + Ru : ge, Ee = ze + ee;
    if (R.indexOf(Ee) > -1)
      continue;
    R.push(Ee);
    const De = b(ee, se);
    for (let le = 0; le < De.length; ++le) {
      const k = De[le];
      R.push(ze + k);
    }
    O = p + (O.length > 0 ? " " + O : O);
  }
  return O;
}, Ep = (...c) => {
  let i = 0, f, r, b = "";
  for (; i < c.length; )
    (f = c[i++]) && (r = Gv(f)) && (b && (b += " "), b += r);
  return b;
}, Gv = (c) => {
  if (typeof c == "string")
    return c;
  let i, f = "";
  for (let r = 0; r < c.length; r++)
    c[r] && (i = Gv(c[r])) && (f && (f += " "), f += i);
  return f;
}, xp = (c, ...i) => {
  let f, r, b, T;
  const C = (j) => {
    const O = i.reduce((U, p) => p(U), c());
    return f = yp(O), r = f.cache.get, b = f.cache.set, T = R, R(j);
  }, R = (j) => {
    const O = r(j);
    if (O)
      return O;
    const U = Sp(j, f);
    return b(j, U), U;
  };
  return T = C, (...j) => T(Ep(...j));
}, Tp = [], Pe = (c) => {
  const i = (f) => f[c] || Tp;
  return i.isThemeGetter = !0, i.themeKey = c, i;
}, Vv = /^\[(?:(\w[\w-]*):)?(.+)\]$/i, Xv = /^\((?:(\w[\w-]*):)?(.+)\)$/i, _p = /^\d+(?:\.\d+)?\/\d+(?:\.\d+)?$/, zp = /^(\d+(\.\d+)?)?(xs|sm|md|lg|xl)$/, Cp = /\d+(%|px|r?em|[sdl]?v([hwib]|min|max)|pt|pc|in|cm|mm|Q|cap|ch|ex|r?lh|cq(w|h|i|b|min|max))|\b(calc|min|max|clamp)\(.+\)|^--spacing\(.+\)|^0$/, Qv = /^(rgba?|hsla?|hwb|(ok)?(lab|lch)|color-mix|color|light-dark|contrast-color|device-cmyk|--alpha)\(.+\)$/i, Ap = /^(?:_*[+-]?(?:\d|\.\d)|[\w-]+\(|_*(?:inherit|initial|revert(?:-layer)?|unset)_*$)/i, Np = /^(inset_)?-?((\d+)?\.?(\d+)[a-z]+|0)_-?((\d+)?\.?(\d+)[a-z]+|0)/, wp = /^(url|image|image-set|cross-fade|element|(repeating-)?(linear|radial|conic)-gradient)\(.+\)$/, sn = (c) => _p.test(c), ve = (c) => !!c && !Number.isNaN(Number(c)), hl = (c) => !!c && Number.isInteger(Number(c)), ds = (c) => c.endsWith("%") && ve(c.slice(0, -1)), Ol = (c) => zp.test(c), Zv = () => !0, Op = (c) => (
  // `colorFunctionRegex` check is necessary because color functions can have percentages in them which which would be incorrectly classified as lengths.
  // For example, `hsl(0 0% 0%)` would be classified as a length without this check.
  // I could also use lookbehind assertion in `lengthUnitRegex` but that isn't supported widely enough.
  Cp.test(c) && !Qv.test(c)
), Rp = (c) => (
  // Mask stops default to positions for variables and non-color CSS functions, including angles, so color functions need to be excluded explicitly.
  Ap.test(c) && !Qv.test(c)
), _s = () => !1, Up = (c) => Np.test(c), Mp = (c) => wp.test(c), Dp = (c) => !W(c) && !P(c), jp = (c) => c.startsWith("@container") && (c[10] === "/" && c[11] !== void 0 || c[11] === "s" && c[16] !== void 0 && c.startsWith("-size/", 10) || c[11] === "n" && c[18] !== void 0 && c.startsWith("-normal/", 10)), Hp = (c) => Ml(c, Iv, _s), W = (c) => Vv.test(c), jn = (c) => Ml(c, $v, Op), kp = (c) => Ml(c, Fv, Rp), Bp = (c) => Ml(c, Jp, ve), Lp = (c) => Ml(c, Pv, Zv), Yp = (c) => Ml(c, Wv, _s), qp = (c) => Ml(c, Kv, _s), Gp = (c) => Ml(c, Jv, Mp), fc = (c) => Ml(c, eg, Up), P = (c) => Xv.test(c), Ra = (c) => fn(c, $v), Vp = (c) => fn(c, Fv, !0), Xp = (c) => fn(c, Wv), pv = (c) => fn(c, Kv), Qp = (c) => fn(c, Iv), Zp = (c) => fn(c, Jv), dc = (c) => fn(c, eg, !0), Kp = (c) => fn(c, Pv, !0), Ml = (c, i, f) => {
  const r = Vv.exec(c);
  return r ? r[1] ? i(r[1]) : f(r[2]) : !1;
}, fn = (c, i, f = !1) => {
  const r = Xv.exec(c);
  return r ? r[1] ? i(r[1]) : f : !1;
}, Kv = (c) => c === "position" || c === "percentage", Jv = (c) => c === "image" || c === "url", Iv = (c) => c === "length" || c === "size" || c === "bg-size", $v = (c) => c === "length", Fv = (c) => c !== "color", Jp = (c) => c === "number", Wv = (c) => c === "family-name", Pv = (c) => c === "number" || c === "weight", eg = (c) => c === "shadow", Ip = () => {
  const c = Pe("color"), i = Pe("font"), f = Pe("text"), r = Pe("font-weight"), b = Pe("tracking"), T = Pe("leading"), C = Pe("breakpoint"), R = Pe("container"), j = Pe("spacing"), O = Pe("radius"), U = Pe("shadow"), p = Pe("inset-shadow"), H = Pe("text-shadow"), I = Pe("drop-shadow"), $ = Pe("blur"), re = Pe("perspective"), Q = Pe("aspect"), se = Pe("ease"), ee = Pe("animate"), ge = () => ["auto", "avoid", "all", "avoid-page", "page", "left", "right", "column"], ze = () => [
    "center",
    "top",
    "bottom",
    "left",
    "right",
    "top-left",
    // Deprecated since Tailwind CSS v4.1.0, see https://github.com/tailwindlabs/tailwindcss/pull/17378
    "left-top",
    "top-right",
    // Deprecated since Tailwind CSS v4.1.0, see https://github.com/tailwindlabs/tailwindcss/pull/17378
    "right-top",
    "bottom-right",
    // Deprecated since Tailwind CSS v4.1.0, see https://github.com/tailwindlabs/tailwindcss/pull/17378
    "right-bottom",
    "bottom-left",
    // Deprecated since Tailwind CSS v4.1.0, see https://github.com/tailwindlabs/tailwindcss/pull/17378
    "left-bottom"
  ], Ee = () => [...ze(), P, W], De = () => ["auto", "hidden", "clip", "visible", "scroll"], le = () => ["auto", "contain", "none"], k = () => [P, W, j], Ue = () => [sn, "full", "auto", ...k()], qe = () => [hl, "none", "subgrid", P, W], Ge = () => ["auto", {
    span: ["full", hl, P, W]
  }, hl, P, W], Be = () => [hl, "auto", P, W], mt = () => ["auto", "min", "max", "fr", P, W], at = () => ["start", "end", "center", "between", "around", "evenly", "stretch", "baseline", "center-safe", "end-safe"], Ae = () => ["start", "end", "center", "stretch", "center-safe", "end-safe"], X = () => ["auto", ...k()], ae = () => [sn, "auto", "full", "dvw", "dvh", "lvw", "lvh", "svw", "svh", "min", "max", "fit", ...k()], ce = () => [R, sn, "screen", "full", "dvw", "lvw", "svw", "min", "max", "fit", ...k()], m = () => [sn, "screen", "full", "lh", "dvh", "lvh", "svh", "min", "max", "fit", ...k()], g = () => [c, P, W], q = () => [...ze(), pv, qp, {
    position: [P, W]
  }], G = () => ["no-repeat", {
    repeat: ["", "x", "y", "space", "round"]
  }], Y = () => ["auto", "cover", "contain", Qp, Hp, {
    size: [P, W]
  }], d = () => [ds, Ra, jn], v = () => [
    // Deprecated since Tailwind CSS v4.0.0
    "",
    "none",
    "full",
    O,
    P,
    W
  ], _ = () => ["", ve, Ra, jn], B = () => ["solid", "dashed", "dotted", "double"], K = () => ["normal", "multiply", "screen", "overlay", "darken", "lighten", "color-dodge", "color-burn", "hard-light", "soft-light", "difference", "exclusion", "hue", "saturation", "color", "luminosity"], V = () => [ve, ds, Vp, kp], ie = () => [
    // Deprecated since Tailwind CSS v4.0.0
    "",
    "none",
    $,
    P,
    W
  ], J = () => ["none", ve, P, W], ne = () => ["none", ve, P, W], Le = () => [ve, P, W], kt = () => [sn, "full", ...k()];
  return {
    cacheSize: 500,
    theme: {
      animate: ["spin", "ping", "pulse", "bounce"],
      aspect: ["video"],
      blur: [Ol],
      breakpoint: [Ol],
      color: [Zv],
      container: [Ol],
      "drop-shadow": [Ol],
      ease: ["in", "out", "in-out"],
      font: [Dp],
      "font-weight": ["thin", "extralight", "light", "normal", "medium", "semibold", "bold", "extrabold", "black"],
      "inset-shadow": [Ol],
      leading: ["none", "tight", "snug", "normal", "relaxed", "loose"],
      perspective: ["dramatic", "near", "normal", "midrange", "distant", "none"],
      radius: [Ol],
      shadow: [Ol],
      spacing: ["px", ve],
      text: [Ol],
      "text-shadow": [Ol],
      tracking: ["tighter", "tight", "normal", "wide", "wider", "widest"]
    },
    classGroups: {
      // --------------
      // --- Layout ---
      // --------------
      /**
       * Aspect Ratio
       * @see https://tailwindcss.com/docs/aspect-ratio
       */
      aspect: [{
        aspect: ["auto", "square", sn, W, P, Q]
      }],
      /**
       * Container
       * @see https://tailwindcss.com/docs/container
       * @deprecated since Tailwind CSS v4.0.0
       */
      container: ["container"],
      /**
       * Container Type
       * @see https://tailwindcss.com/docs/responsive-design#container-queries
       */
      "container-type": [{
        "@container": ["", "normal", "size", P, W]
      }],
      /**
       * Container Name
       * @see https://tailwindcss.com/docs/responsive-design#named-containers
       */
      "container-named": [jp],
      /**
       * Columns
       * @see https://tailwindcss.com/docs/columns
       */
      columns: [{
        columns: [ve, "auto", W, P, R]
      }],
      /**
       * Break After
       * @see https://tailwindcss.com/docs/break-after
       */
      "break-after": [{
        "break-after": ge()
      }],
      /**
       * Break Before
       * @see https://tailwindcss.com/docs/break-before
       */
      "break-before": [{
        "break-before": ge()
      }],
      /**
       * Break Inside
       * @see https://tailwindcss.com/docs/break-inside
       */
      "break-inside": [{
        "break-inside": ["auto", "avoid", "avoid-page", "avoid-column"]
      }],
      /**
       * Box Decoration Break
       * @see https://tailwindcss.com/docs/box-decoration-break
       */
      "box-decoration": [{
        "box-decoration": ["slice", "clone"]
      }],
      /**
       * Box Sizing
       * @see https://tailwindcss.com/docs/box-sizing
       */
      box: [{
        box: ["border", "content"]
      }],
      /**
       * Display
       * @see https://tailwindcss.com/docs/display
       */
      display: ["block", "inline-block", "inline", "flex", "inline-flex", "table", "inline-table", "table-caption", "table-cell", "table-column", "table-column-group", "table-footer-group", "table-header-group", "table-row-group", "table-row", "flow-root", "grid", "inline-grid", "contents", "list-item", "hidden"],
      /**
       * Screen Reader Only
       * @see https://tailwindcss.com/docs/display#screen-reader-only
       */
      sr: ["sr-only"],
      /**
       * Not Screen Reader Only
       * @see https://tailwindcss.com/docs/display#screen-reader-only
       */
      "not-sr": ["not-sr-only"],
      /**
       * Floats
       * @see https://tailwindcss.com/docs/float
       */
      float: [{
        float: ["right", "left", "none", "start", "end"]
      }],
      /**
       * Clear
       * @see https://tailwindcss.com/docs/clear
       */
      clear: [{
        clear: ["left", "right", "both", "none", "start", "end"]
      }],
      /**
       * Isolation
       * @see https://tailwindcss.com/docs/isolation
       */
      isolation: ["isolate", "isolation-auto"],
      /**
       * Object Fit
       * @see https://tailwindcss.com/docs/object-fit
       */
      "object-fit": [{
        object: ["contain", "cover", "fill", "none", "scale-down"]
      }],
      /**
       * Object Position
       * @see https://tailwindcss.com/docs/object-position
       */
      "object-position": [{
        object: Ee()
      }],
      /**
       * Overflow
       * @see https://tailwindcss.com/docs/overflow
       */
      overflow: [{
        overflow: De()
      }],
      /**
       * Overflow X
       * @see https://tailwindcss.com/docs/overflow
       */
      "overflow-x": [{
        "overflow-x": De()
      }],
      /**
       * Overflow Y
       * @see https://tailwindcss.com/docs/overflow
       */
      "overflow-y": [{
        "overflow-y": De()
      }],
      /**
       * Overscroll Behavior
       * @see https://tailwindcss.com/docs/overscroll-behavior
       */
      overscroll: [{
        overscroll: le()
      }],
      /**
       * Overscroll Behavior X
       * @see https://tailwindcss.com/docs/overscroll-behavior
       */
      "overscroll-x": [{
        "overscroll-x": le()
      }],
      /**
       * Overscroll Behavior Y
       * @see https://tailwindcss.com/docs/overscroll-behavior
       */
      "overscroll-y": [{
        "overscroll-y": le()
      }],
      /**
       * Position
       * @see https://tailwindcss.com/docs/position
       */
      position: ["static", "fixed", "absolute", "relative", "sticky"],
      /**
       * Inset
       * @see https://tailwindcss.com/docs/top-right-bottom-left
       */
      inset: [{
        inset: Ue()
      }],
      /**
       * Inset Inline
       * @see https://tailwindcss.com/docs/top-right-bottom-left
       */
      "inset-x": [{
        "inset-x": Ue()
      }],
      /**
       * Inset Block
       * @see https://tailwindcss.com/docs/top-right-bottom-left
       */
      "inset-y": [{
        "inset-y": Ue()
      }],
      /**
       * Inset Inline Start
       * @see https://tailwindcss.com/docs/top-right-bottom-left
       * @todo class group will be renamed to `inset-s` in next major release
       */
      start: [{
        "inset-s": Ue(),
        /**
         * @deprecated since Tailwind CSS v4.2.0 in favor of `inset-s-*` utilities.
         * @see https://github.com/tailwindlabs/tailwindcss/pull/19613
         */
        start: Ue()
      }],
      /**
       * Inset Inline End
       * @see https://tailwindcss.com/docs/top-right-bottom-left
       * @todo class group will be renamed to `inset-e` in next major release
       */
      end: [{
        "inset-e": Ue(),
        /**
         * @deprecated since Tailwind CSS v4.2.0 in favor of `inset-e-*` utilities.
         * @see https://github.com/tailwindlabs/tailwindcss/pull/19613
         */
        end: Ue()
      }],
      /**
       * Inset Block Start
       * @see https://tailwindcss.com/docs/top-right-bottom-left
       */
      "inset-bs": [{
        "inset-bs": Ue()
      }],
      /**
       * Inset Block End
       * @see https://tailwindcss.com/docs/top-right-bottom-left
       */
      "inset-be": [{
        "inset-be": Ue()
      }],
      /**
       * Top
       * @see https://tailwindcss.com/docs/top-right-bottom-left
       */
      top: [{
        top: Ue()
      }],
      /**
       * Right
       * @see https://tailwindcss.com/docs/top-right-bottom-left
       */
      right: [{
        right: Ue()
      }],
      /**
       * Bottom
       * @see https://tailwindcss.com/docs/top-right-bottom-left
       */
      bottom: [{
        bottom: Ue()
      }],
      /**
       * Left
       * @see https://tailwindcss.com/docs/top-right-bottom-left
       */
      left: [{
        left: Ue()
      }],
      /**
       * Visibility
       * @see https://tailwindcss.com/docs/visibility
       */
      visibility: ["visible", "invisible", "collapse"],
      /**
       * Z-Index
       * @see https://tailwindcss.com/docs/z-index
       */
      z: [{
        z: [hl, "auto", P, W]
      }],
      // ------------------------
      // --- Flexbox and Grid ---
      // ------------------------
      /**
       * Flex Basis
       * @see https://tailwindcss.com/docs/flex-basis
       */
      basis: [{
        basis: [sn, "full", "auto", R, ...k()]
      }],
      /**
       * Flex Direction
       * @see https://tailwindcss.com/docs/flex-direction
       */
      "flex-direction": [{
        flex: ["row", "row-reverse", "col", "col-reverse"]
      }],
      /**
       * Flex Wrap
       * @see https://tailwindcss.com/docs/flex-wrap
       */
      "flex-wrap": [{
        flex: ["nowrap", "wrap", "wrap-reverse"]
      }],
      /**
       * Flex
       * @see https://tailwindcss.com/docs/flex
       */
      flex: [{
        flex: [ve, sn, "auto", "initial", "none", P, W]
      }],
      /**
       * Flex Grow
       * @see https://tailwindcss.com/docs/flex-grow
       */
      grow: [{
        grow: ["", ve, P, W]
      }],
      /**
       * Flex Shrink
       * @see https://tailwindcss.com/docs/flex-shrink
       */
      shrink: [{
        shrink: ["", ve, P, W]
      }],
      /**
       * Order
       * @see https://tailwindcss.com/docs/order
       */
      order: [{
        order: [hl, "first", "last", "none", P, W]
      }],
      /**
       * Grid Template Columns
       * @see https://tailwindcss.com/docs/grid-template-columns
       */
      "grid-cols": [{
        "grid-cols": qe()
      }],
      /**
       * Grid Column Start / End
       * @see https://tailwindcss.com/docs/grid-column
       */
      "col-start-end": [{
        col: Ge()
      }],
      /**
       * Grid Column Start
       * @see https://tailwindcss.com/docs/grid-column
       */
      "col-start": [{
        "col-start": Be()
      }],
      /**
       * Grid Column End
       * @see https://tailwindcss.com/docs/grid-column
       */
      "col-end": [{
        "col-end": Be()
      }],
      /**
       * Grid Template Rows
       * @see https://tailwindcss.com/docs/grid-template-rows
       */
      "grid-rows": [{
        "grid-rows": qe()
      }],
      /**
       * Grid Row Start / End
       * @see https://tailwindcss.com/docs/grid-row
       */
      "row-start-end": [{
        row: Ge()
      }],
      /**
       * Grid Row Start
       * @see https://tailwindcss.com/docs/grid-row
       */
      "row-start": [{
        "row-start": Be()
      }],
      /**
       * Grid Row End
       * @see https://tailwindcss.com/docs/grid-row
       */
      "row-end": [{
        "row-end": Be()
      }],
      /**
       * Grid Auto Flow
       * @see https://tailwindcss.com/docs/grid-auto-flow
       */
      "grid-flow": [{
        "grid-flow": ["row", "col", "dense", "row-dense", "col-dense"]
      }],
      /**
       * Grid Auto Columns
       * @see https://tailwindcss.com/docs/grid-auto-columns
       */
      "auto-cols": [{
        "auto-cols": mt()
      }],
      /**
       * Grid Auto Rows
       * @see https://tailwindcss.com/docs/grid-auto-rows
       */
      "auto-rows": [{
        "auto-rows": mt()
      }],
      /**
       * Gap
       * @see https://tailwindcss.com/docs/gap
       */
      gap: [{
        gap: k()
      }],
      /**
       * Gap X
       * @see https://tailwindcss.com/docs/gap
       */
      "gap-x": [{
        "gap-x": k()
      }],
      /**
       * Gap Y
       * @see https://tailwindcss.com/docs/gap
       */
      "gap-y": [{
        "gap-y": k()
      }],
      /**
       * Justify Content
       * @see https://tailwindcss.com/docs/justify-content
       */
      "justify-content": [{
        justify: [...at(), "normal"]
      }],
      /**
       * Justify Items
       * @see https://tailwindcss.com/docs/justify-items
       */
      "justify-items": [{
        "justify-items": [...Ae(), "normal"]
      }],
      /**
       * Justify Self
       * @see https://tailwindcss.com/docs/justify-self
       */
      "justify-self": [{
        "justify-self": ["auto", ...Ae()]
      }],
      /**
       * Align Content
       * @see https://tailwindcss.com/docs/align-content
       */
      "align-content": [{
        content: ["normal", ...at()]
      }],
      /**
       * Align Items
       * @see https://tailwindcss.com/docs/align-items
       */
      "align-items": [{
        items: [...Ae(), {
          baseline: ["", "last"]
        }]
      }],
      /**
       * Align Self
       * @see https://tailwindcss.com/docs/align-self
       */
      "align-self": [{
        self: ["auto", ...Ae(), {
          baseline: ["", "last"]
        }]
      }],
      /**
       * Place Content
       * @see https://tailwindcss.com/docs/place-content
       */
      "place-content": [{
        "place-content": at()
      }],
      /**
       * Place Items
       * @see https://tailwindcss.com/docs/place-items
       */
      "place-items": [{
        "place-items": [...Ae(), "baseline"]
      }],
      /**
       * Place Self
       * @see https://tailwindcss.com/docs/place-self
       */
      "place-self": [{
        "place-self": ["auto", ...Ae()]
      }],
      // Spacing
      /**
       * Padding
       * @see https://tailwindcss.com/docs/padding
       */
      p: [{
        p: k()
      }],
      /**
       * Padding Inline
       * @see https://tailwindcss.com/docs/padding
       */
      px: [{
        px: k()
      }],
      /**
       * Padding Block
       * @see https://tailwindcss.com/docs/padding
       */
      py: [{
        py: k()
      }],
      /**
       * Padding Inline Start
       * @see https://tailwindcss.com/docs/padding
       */
      ps: [{
        ps: k()
      }],
      /**
       * Padding Inline End
       * @see https://tailwindcss.com/docs/padding
       */
      pe: [{
        pe: k()
      }],
      /**
       * Padding Block Start
       * @see https://tailwindcss.com/docs/padding
       */
      pbs: [{
        pbs: k()
      }],
      /**
       * Padding Block End
       * @see https://tailwindcss.com/docs/padding
       */
      pbe: [{
        pbe: k()
      }],
      /**
       * Padding Top
       * @see https://tailwindcss.com/docs/padding
       */
      pt: [{
        pt: k()
      }],
      /**
       * Padding Right
       * @see https://tailwindcss.com/docs/padding
       */
      pr: [{
        pr: k()
      }],
      /**
       * Padding Bottom
       * @see https://tailwindcss.com/docs/padding
       */
      pb: [{
        pb: k()
      }],
      /**
       * Padding Left
       * @see https://tailwindcss.com/docs/padding
       */
      pl: [{
        pl: k()
      }],
      /**
       * Margin
       * @see https://tailwindcss.com/docs/margin
       */
      m: [{
        m: X()
      }],
      /**
       * Margin Inline
       * @see https://tailwindcss.com/docs/margin
       */
      mx: [{
        mx: X()
      }],
      /**
       * Margin Block
       * @see https://tailwindcss.com/docs/margin
       */
      my: [{
        my: X()
      }],
      /**
       * Margin Inline Start
       * @see https://tailwindcss.com/docs/margin
       */
      ms: [{
        ms: X()
      }],
      /**
       * Margin Inline End
       * @see https://tailwindcss.com/docs/margin
       */
      me: [{
        me: X()
      }],
      /**
       * Margin Block Start
       * @see https://tailwindcss.com/docs/margin
       */
      mbs: [{
        mbs: X()
      }],
      /**
       * Margin Block End
       * @see https://tailwindcss.com/docs/margin
       */
      mbe: [{
        mbe: X()
      }],
      /**
       * Margin Top
       * @see https://tailwindcss.com/docs/margin
       */
      mt: [{
        mt: X()
      }],
      /**
       * Margin Right
       * @see https://tailwindcss.com/docs/margin
       */
      mr: [{
        mr: X()
      }],
      /**
       * Margin Bottom
       * @see https://tailwindcss.com/docs/margin
       */
      mb: [{
        mb: X()
      }],
      /**
       * Margin Left
       * @see https://tailwindcss.com/docs/margin
       */
      ml: [{
        ml: X()
      }],
      /**
       * Space Between X
       * @see https://tailwindcss.com/docs/margin#adding-space-between-children
       */
      "space-x": [{
        "space-x": k()
      }],
      /**
       * Space Between X Reverse
       * @see https://tailwindcss.com/docs/margin#adding-space-between-children
       */
      "space-x-reverse": ["space-x-reverse"],
      /**
       * Space Between Y
       * @see https://tailwindcss.com/docs/margin#adding-space-between-children
       */
      "space-y": [{
        "space-y": k()
      }],
      /**
       * Space Between Y Reverse
       * @see https://tailwindcss.com/docs/margin#adding-space-between-children
       */
      "space-y-reverse": ["space-y-reverse"],
      // --------------
      // --- Sizing ---
      // --------------
      /**
       * Size
       * @see https://tailwindcss.com/docs/width#setting-both-width-and-height
       */
      size: [{
        size: ae()
      }],
      /**
       * Inline Size
       * @see https://tailwindcss.com/docs/inline-size
       */
      "inline-size": [{
        inline: ["auto", ...ce()]
      }],
      /**
       * Min-Inline Size
       * @see https://tailwindcss.com/docs/min-inline-size
       */
      "min-inline-size": [{
        "min-inline": ["auto", ...ce()]
      }],
      /**
       * Max-Inline Size
       * @see https://tailwindcss.com/docs/max-inline-size
       */
      "max-inline-size": [{
        "max-inline": ["none", ...ce()]
      }],
      /**
       * Block Size
       * @see https://tailwindcss.com/docs/block-size
       */
      "block-size": [{
        block: ["auto", ...m()]
      }],
      /**
       * Min-Block Size
       * @see https://tailwindcss.com/docs/min-block-size
       */
      "min-block-size": [{
        "min-block": ["auto", ...m()]
      }],
      /**
       * Max-Block Size
       * @see https://tailwindcss.com/docs/max-block-size
       */
      "max-block-size": [{
        "max-block": ["none", ...m()]
      }],
      /**
       * Width
       * @see https://tailwindcss.com/docs/width
       */
      w: [{
        w: [R, "screen", ...ae()]
      }],
      /**
       * Min-Width
       * @see https://tailwindcss.com/docs/min-width
       */
      "min-w": [{
        "min-w": [
          R,
          "screen",
          /** Deprecated. @see https://github.com/tailwindlabs/tailwindcss.com/issues/2027#issuecomment-2620152757 */
          "none",
          ...ae()
        ]
      }],
      /**
       * Max-Width
       * @see https://tailwindcss.com/docs/max-width
       */
      "max-w": [{
        "max-w": [
          R,
          "screen",
          "none",
          /** Deprecated since Tailwind CSS v4.0.0. @see https://github.com/tailwindlabs/tailwindcss.com/issues/2027#issuecomment-2620152757 */
          "prose",
          /** Deprecated since Tailwind CSS v4.0.0. @see https://github.com/tailwindlabs/tailwindcss.com/issues/2027#issuecomment-2620152757 */
          {
            screen: [C]
          },
          ...ae()
        ]
      }],
      /**
       * Height
       * @see https://tailwindcss.com/docs/height
       */
      h: [{
        h: ["screen", "lh", ...ae()]
      }],
      /**
       * Min-Height
       * @see https://tailwindcss.com/docs/min-height
       */
      "min-h": [{
        "min-h": ["screen", "lh", "none", ...ae()]
      }],
      /**
       * Max-Height
       * @see https://tailwindcss.com/docs/max-height
       */
      "max-h": [{
        "max-h": ["screen", "lh", "none", ...ae()]
      }],
      // ------------------
      // --- Typography ---
      // ------------------
      /**
       * Font Size
       * @see https://tailwindcss.com/docs/font-size
       */
      "font-size": [{
        text: ["base", f, Ra, jn]
      }],
      /**
       * Font Smoothing
       * @see https://tailwindcss.com/docs/font-smoothing
       */
      "font-smoothing": ["antialiased", "subpixel-antialiased"],
      /**
       * Font Style
       * @see https://tailwindcss.com/docs/font-style
       */
      "font-style": ["italic", "not-italic"],
      /**
       * Font Weight
       * @see https://tailwindcss.com/docs/font-weight
       */
      "font-weight": [{
        font: [r, Kp, Lp]
      }],
      /**
       * Font Stretch
       * @see https://tailwindcss.com/docs/font-stretch
       */
      "font-stretch": [{
        "font-stretch": ["ultra-condensed", "extra-condensed", "condensed", "semi-condensed", "normal", "semi-expanded", "expanded", "extra-expanded", "ultra-expanded", ds, W]
      }],
      /**
       * Font Family
       * @see https://tailwindcss.com/docs/font-family
       */
      "font-family": [{
        font: [Xp, Yp, i]
      }],
      /**
       * Font Feature Settings
       * @see https://tailwindcss.com/docs/font-feature-settings
       */
      "font-features": [{
        "font-features": [W]
      }],
      /**
       * Font Variant Numeric
       * @see https://tailwindcss.com/docs/font-variant-numeric
       */
      "fvn-normal": ["normal-nums"],
      /**
       * Font Variant Numeric
       * @see https://tailwindcss.com/docs/font-variant-numeric
       */
      "fvn-ordinal": ["ordinal"],
      /**
       * Font Variant Numeric
       * @see https://tailwindcss.com/docs/font-variant-numeric
       */
      "fvn-slashed-zero": ["slashed-zero"],
      /**
       * Font Variant Numeric
       * @see https://tailwindcss.com/docs/font-variant-numeric
       */
      "fvn-figure": ["lining-nums", "oldstyle-nums"],
      /**
       * Font Variant Numeric
       * @see https://tailwindcss.com/docs/font-variant-numeric
       */
      "fvn-spacing": ["proportional-nums", "tabular-nums"],
      /**
       * Font Variant Numeric
       * @see https://tailwindcss.com/docs/font-variant-numeric
       */
      "fvn-fraction": ["diagonal-fractions", "stacked-fractions"],
      /**
       * Letter Spacing
       * @see https://tailwindcss.com/docs/letter-spacing
       */
      tracking: [{
        tracking: [b, P, W]
      }],
      /**
       * Line Clamp
       * @see https://tailwindcss.com/docs/line-clamp
       */
      "line-clamp": [{
        "line-clamp": [ve, "none", P, W]
      }],
      /**
       * Line Height
       * @see https://tailwindcss.com/docs/line-height
       */
      leading: [{
        leading: [
          "none",
          /** Deprecated since Tailwind CSS v4.0.0. @see https://github.com/tailwindlabs/tailwindcss.com/issues/2027#issuecomment-2620152757 */
          T,
          ...k()
        ]
      }],
      /**
       * List Style Image
       * @see https://tailwindcss.com/docs/list-style-image
       */
      "list-image": [{
        "list-image": ["none", P, W]
      }],
      /**
       * List Style Position
       * @see https://tailwindcss.com/docs/list-style-position
       */
      "list-style-position": [{
        list: ["inside", "outside"]
      }],
      /**
       * List Style Type
       * @see https://tailwindcss.com/docs/list-style-type
       */
      "list-style-type": [{
        list: ["disc", "decimal", "none", P, W]
      }],
      /**
       * Text Alignment
       * @see https://tailwindcss.com/docs/text-align
       */
      "text-alignment": [{
        text: ["left", "center", "right", "justify", "start", "end"]
      }],
      /**
       * Placeholder Color
       * @deprecated since Tailwind CSS v3.0.0
       * @see https://v3.tailwindcss.com/docs/placeholder-color
       */
      "placeholder-color": [{
        placeholder: g()
      }],
      /**
       * Text Color
       * @see https://tailwindcss.com/docs/text-color
       */
      "text-color": [{
        text: g()
      }],
      /**
       * Text Decoration
       * @see https://tailwindcss.com/docs/text-decoration
       */
      "text-decoration": ["underline", "overline", "line-through", "no-underline"],
      /**
       * Text Decoration Style
       * @see https://tailwindcss.com/docs/text-decoration-style
       */
      "text-decoration-style": [{
        decoration: [...B(), "wavy"]
      }],
      /**
       * Text Decoration Thickness
       * @see https://tailwindcss.com/docs/text-decoration-thickness
       */
      "text-decoration-thickness": [{
        decoration: [ve, "from-font", "auto", Ra, pv, jn]
      }],
      /**
       * Text Decoration Color
       * @see https://tailwindcss.com/docs/text-decoration-color
       */
      "text-decoration-color": [{
        decoration: g()
      }],
      /**
       * Text Underline Offset
       * @see https://tailwindcss.com/docs/text-underline-offset
       */
      "underline-offset": [{
        "underline-offset": [ve, "auto", P, W]
      }],
      /**
       * Text Transform
       * @see https://tailwindcss.com/docs/text-transform
       */
      "text-transform": ["uppercase", "lowercase", "capitalize", "normal-case"],
      /**
       * Text Overflow
       * @see https://tailwindcss.com/docs/text-overflow
       */
      "text-overflow": ["truncate", "text-ellipsis", "text-clip"],
      /**
       * Text Wrap
       * @see https://tailwindcss.com/docs/text-wrap
       */
      "text-wrap": [{
        text: ["wrap", "nowrap", "balance", "pretty"]
      }],
      /**
       * Text Indent
       * @see https://tailwindcss.com/docs/text-indent
       */
      indent: [{
        indent: k()
      }],
      /**
       * Tab Size
       * @see https://tailwindcss.com/docs/tab-size
       */
      "tab-size": [{
        tab: [hl, P, W]
      }],
      /**
       * Vertical Alignment
       * @see https://tailwindcss.com/docs/vertical-align
       */
      "vertical-align": [{
        align: ["baseline", "top", "middle", "bottom", "text-top", "text-bottom", "sub", "super", P, W]
      }],
      /**
       * Whitespace
       * @see https://tailwindcss.com/docs/whitespace
       */
      whitespace: [{
        whitespace: ["normal", "nowrap", "pre", "pre-line", "pre-wrap", "break-spaces"]
      }],
      /**
       * Word Break
       * @see https://tailwindcss.com/docs/word-break
       */
      break: [{
        break: ["normal", "words", "all", "keep"]
      }],
      /**
       * Overflow Wrap
       * @see https://tailwindcss.com/docs/overflow-wrap
       */
      wrap: [{
        wrap: ["break-word", "anywhere", "normal"]
      }],
      /**
       * Hyphens
       * @see https://tailwindcss.com/docs/hyphens
       */
      hyphens: [{
        hyphens: ["none", "manual", "auto"]
      }],
      /**
       * Content
       * @see https://tailwindcss.com/docs/content
       */
      content: [{
        content: ["none", P, W]
      }],
      // -------------------
      // --- Backgrounds ---
      // -------------------
      /**
       * Background Attachment
       * @see https://tailwindcss.com/docs/background-attachment
       */
      "bg-attachment": [{
        bg: ["fixed", "local", "scroll"]
      }],
      /**
       * Background Clip
       * @see https://tailwindcss.com/docs/background-clip
       */
      "bg-clip": [{
        "bg-clip": ["border", "padding", "content", "text"]
      }],
      /**
       * Background Origin
       * @see https://tailwindcss.com/docs/background-origin
       */
      "bg-origin": [{
        "bg-origin": ["border", "padding", "content"]
      }],
      /**
       * Background Position
       * @see https://tailwindcss.com/docs/background-position
       */
      "bg-position": [{
        bg: q()
      }],
      /**
       * Background Repeat
       * @see https://tailwindcss.com/docs/background-repeat
       */
      "bg-repeat": [{
        bg: G()
      }],
      /**
       * Background Size
       * @see https://tailwindcss.com/docs/background-size
       */
      "bg-size": [{
        bg: Y()
      }],
      /**
       * Background Image
       * @see https://tailwindcss.com/docs/background-image
       */
      "bg-image": [{
        bg: ["none", {
          linear: [{
            to: ["t", "tr", "r", "br", "b", "bl", "l", "tl"]
          }, hl, P, W],
          radial: ["", P, W],
          conic: ["", hl, P, W]
        }, Zp, Gp]
      }],
      /**
       * Background Color
       * @see https://tailwindcss.com/docs/background-color
       */
      "bg-color": [{
        bg: g()
      }],
      /**
       * Gradient Color Stops From Position
       * @see https://tailwindcss.com/docs/gradient-color-stops
       */
      "gradient-from-pos": [{
        from: d()
      }],
      /**
       * Gradient Color Stops Via Position
       * @see https://tailwindcss.com/docs/gradient-color-stops
       */
      "gradient-via-pos": [{
        via: d()
      }],
      /**
       * Gradient Color Stops To Position
       * @see https://tailwindcss.com/docs/gradient-color-stops
       */
      "gradient-to-pos": [{
        to: d()
      }],
      /**
       * Gradient Color Stops From
       * @see https://tailwindcss.com/docs/gradient-color-stops
       */
      "gradient-from": [{
        from: g()
      }],
      /**
       * Gradient Color Stops Via
       * @see https://tailwindcss.com/docs/gradient-color-stops
       */
      "gradient-via": [{
        via: g()
      }],
      /**
       * Gradient Color Stops To
       * @see https://tailwindcss.com/docs/gradient-color-stops
       */
      "gradient-to": [{
        to: g()
      }],
      // ---------------
      // --- Borders ---
      // ---------------
      /**
       * Border Radius
       * @see https://tailwindcss.com/docs/border-radius
       */
      rounded: [{
        rounded: v()
      }],
      /**
       * Border Radius Start
       * @see https://tailwindcss.com/docs/border-radius
       */
      "rounded-s": [{
        "rounded-s": v()
      }],
      /**
       * Border Radius End
       * @see https://tailwindcss.com/docs/border-radius
       */
      "rounded-e": [{
        "rounded-e": v()
      }],
      /**
       * Border Radius Top
       * @see https://tailwindcss.com/docs/border-radius
       */
      "rounded-t": [{
        "rounded-t": v()
      }],
      /**
       * Border Radius Right
       * @see https://tailwindcss.com/docs/border-radius
       */
      "rounded-r": [{
        "rounded-r": v()
      }],
      /**
       * Border Radius Bottom
       * @see https://tailwindcss.com/docs/border-radius
       */
      "rounded-b": [{
        "rounded-b": v()
      }],
      /**
       * Border Radius Left
       * @see https://tailwindcss.com/docs/border-radius
       */
      "rounded-l": [{
        "rounded-l": v()
      }],
      /**
       * Border Radius Start Start
       * @see https://tailwindcss.com/docs/border-radius
       */
      "rounded-ss": [{
        "rounded-ss": v()
      }],
      /**
       * Border Radius Start End
       * @see https://tailwindcss.com/docs/border-radius
       */
      "rounded-se": [{
        "rounded-se": v()
      }],
      /**
       * Border Radius End End
       * @see https://tailwindcss.com/docs/border-radius
       */
      "rounded-ee": [{
        "rounded-ee": v()
      }],
      /**
       * Border Radius End Start
       * @see https://tailwindcss.com/docs/border-radius
       */
      "rounded-es": [{
        "rounded-es": v()
      }],
      /**
       * Border Radius Top Left
       * @see https://tailwindcss.com/docs/border-radius
       */
      "rounded-tl": [{
        "rounded-tl": v()
      }],
      /**
       * Border Radius Top Right
       * @see https://tailwindcss.com/docs/border-radius
       */
      "rounded-tr": [{
        "rounded-tr": v()
      }],
      /**
       * Border Radius Bottom Right
       * @see https://tailwindcss.com/docs/border-radius
       */
      "rounded-br": [{
        "rounded-br": v()
      }],
      /**
       * Border Radius Bottom Left
       * @see https://tailwindcss.com/docs/border-radius
       */
      "rounded-bl": [{
        "rounded-bl": v()
      }],
      /**
       * Border Width
       * @see https://tailwindcss.com/docs/border-width
       */
      "border-w": [{
        border: _()
      }],
      /**
       * Border Width Inline
       * @see https://tailwindcss.com/docs/border-width
       */
      "border-w-x": [{
        "border-x": _()
      }],
      /**
       * Border Width Block
       * @see https://tailwindcss.com/docs/border-width
       */
      "border-w-y": [{
        "border-y": _()
      }],
      /**
       * Border Width Inline Start
       * @see https://tailwindcss.com/docs/border-width
       */
      "border-w-s": [{
        "border-s": _()
      }],
      /**
       * Border Width Inline End
       * @see https://tailwindcss.com/docs/border-width
       */
      "border-w-e": [{
        "border-e": _()
      }],
      /**
       * Border Width Block Start
       * @see https://tailwindcss.com/docs/border-width
       */
      "border-w-bs": [{
        "border-bs": _()
      }],
      /**
       * Border Width Block End
       * @see https://tailwindcss.com/docs/border-width
       */
      "border-w-be": [{
        "border-be": _()
      }],
      /**
       * Border Width Top
       * @see https://tailwindcss.com/docs/border-width
       */
      "border-w-t": [{
        "border-t": _()
      }],
      /**
       * Border Width Right
       * @see https://tailwindcss.com/docs/border-width
       */
      "border-w-r": [{
        "border-r": _()
      }],
      /**
       * Border Width Bottom
       * @see https://tailwindcss.com/docs/border-width
       */
      "border-w-b": [{
        "border-b": _()
      }],
      /**
       * Border Width Left
       * @see https://tailwindcss.com/docs/border-width
       */
      "border-w-l": [{
        "border-l": _()
      }],
      /**
       * Divide Width X
       * @see https://tailwindcss.com/docs/border-width#between-children
       */
      "divide-x": [{
        "divide-x": _()
      }],
      /**
       * Divide Width X Reverse
       * @see https://tailwindcss.com/docs/border-width#between-children
       */
      "divide-x-reverse": ["divide-x-reverse"],
      /**
       * Divide Width Y
       * @see https://tailwindcss.com/docs/border-width#between-children
       */
      "divide-y": [{
        "divide-y": _()
      }],
      /**
       * Divide Width Y Reverse
       * @see https://tailwindcss.com/docs/border-width#between-children
       */
      "divide-y-reverse": ["divide-y-reverse"],
      /**
       * Border Style
       * @see https://tailwindcss.com/docs/border-style
       */
      "border-style": [{
        border: [...B(), "hidden", "none"]
      }],
      /**
       * Divide Style
       * @see https://tailwindcss.com/docs/border-style#setting-the-divider-style
       */
      "divide-style": [{
        divide: [...B(), "hidden", "none"]
      }],
      /**
       * Border Color
       * @see https://tailwindcss.com/docs/border-color
       */
      "border-color": [{
        border: g()
      }],
      /**
       * Border Color Inline
       * @see https://tailwindcss.com/docs/border-color
       */
      "border-color-x": [{
        "border-x": g()
      }],
      /**
       * Border Color Block
       * @see https://tailwindcss.com/docs/border-color
       */
      "border-color-y": [{
        "border-y": g()
      }],
      /**
       * Border Color Inline Start
       * @see https://tailwindcss.com/docs/border-color
       */
      "border-color-s": [{
        "border-s": g()
      }],
      /**
       * Border Color Inline End
       * @see https://tailwindcss.com/docs/border-color
       */
      "border-color-e": [{
        "border-e": g()
      }],
      /**
       * Border Color Block Start
       * @see https://tailwindcss.com/docs/border-color
       */
      "border-color-bs": [{
        "border-bs": g()
      }],
      /**
       * Border Color Block End
       * @see https://tailwindcss.com/docs/border-color
       */
      "border-color-be": [{
        "border-be": g()
      }],
      /**
       * Border Color Top
       * @see https://tailwindcss.com/docs/border-color
       */
      "border-color-t": [{
        "border-t": g()
      }],
      /**
       * Border Color Right
       * @see https://tailwindcss.com/docs/border-color
       */
      "border-color-r": [{
        "border-r": g()
      }],
      /**
       * Border Color Bottom
       * @see https://tailwindcss.com/docs/border-color
       */
      "border-color-b": [{
        "border-b": g()
      }],
      /**
       * Border Color Left
       * @see https://tailwindcss.com/docs/border-color
       */
      "border-color-l": [{
        "border-l": g()
      }],
      /**
       * Divide Color
       * @see https://tailwindcss.com/docs/divide-color
       */
      "divide-color": [{
        divide: g()
      }],
      /**
       * Outline Style
       * @see https://tailwindcss.com/docs/outline-style
       */
      "outline-style": [{
        outline: [...B(), "none", "hidden"]
      }],
      /**
       * Outline Offset
       * @see https://tailwindcss.com/docs/outline-offset
       */
      "outline-offset": [{
        "outline-offset": [ve, P, W]
      }],
      /**
       * Outline Width
       * @see https://tailwindcss.com/docs/outline-width
       */
      "outline-w": [{
        outline: ["", ve, Ra, jn]
      }],
      /**
       * Outline Color
       * @see https://tailwindcss.com/docs/outline-color
       */
      "outline-color": [{
        outline: g()
      }],
      // ---------------
      // --- Effects ---
      // ---------------
      /**
       * Box Shadow
       * @see https://tailwindcss.com/docs/box-shadow
       */
      shadow: [{
        shadow: [
          // Deprecated since Tailwind CSS v4.0.0
          "",
          // Deprecated since Tailwind CSS v4.0.0
          "inner",
          "none",
          U,
          dc,
          fc
        ]
      }],
      /**
       * Box Shadow Color
       * @see https://tailwindcss.com/docs/box-shadow#setting-the-shadow-color
       */
      "shadow-color": [{
        shadow: g()
      }],
      /**
       * Inset Box Shadow
       * @see https://tailwindcss.com/docs/box-shadow#adding-an-inset-shadow
       */
      "inset-shadow": [{
        "inset-shadow": ["none", p, dc, fc]
      }],
      /**
       * Inset Box Shadow Color
       * @see https://tailwindcss.com/docs/box-shadow#setting-the-inset-shadow-color
       */
      "inset-shadow-color": [{
        "inset-shadow": g()
      }],
      /**
       * Ring Width
       * @see https://tailwindcss.com/docs/box-shadow#adding-a-ring
       */
      "ring-w": [{
        ring: _()
      }],
      /**
       * Ring Width Inset
       * @see https://v3.tailwindcss.com/docs/ring-width#inset-rings
       * @deprecated since Tailwind CSS v4.0.0
       * @see https://github.com/tailwindlabs/tailwindcss/blob/v4.0.0/packages/tailwindcss/src/utilities.ts#L4158
       */
      "ring-w-inset": ["ring-inset"],
      /**
       * Ring Color
       * @see https://tailwindcss.com/docs/box-shadow#setting-the-ring-color
       */
      "ring-color": [{
        ring: g()
      }],
      /**
       * Ring Offset Width
       * @see https://v3.tailwindcss.com/docs/ring-offset-width
       * @deprecated since Tailwind CSS v4.0.0
       * @see https://github.com/tailwindlabs/tailwindcss/blob/v4.0.0/packages/tailwindcss/src/utilities.ts#L4158
       */
      "ring-offset-w": [{
        "ring-offset": [ve, jn]
      }],
      /**
       * Ring Offset Color
       * @see https://v3.tailwindcss.com/docs/ring-offset-color
       * @deprecated since Tailwind CSS v4.0.0
       * @see https://github.com/tailwindlabs/tailwindcss/blob/v4.0.0/packages/tailwindcss/src/utilities.ts#L4158
       */
      "ring-offset-color": [{
        "ring-offset": g()
      }],
      /**
       * Inset Ring Width
       * @see https://tailwindcss.com/docs/box-shadow#adding-an-inset-ring
       */
      "inset-ring-w": [{
        "inset-ring": _()
      }],
      /**
       * Inset Ring Color
       * @see https://tailwindcss.com/docs/box-shadow#setting-the-inset-ring-color
       */
      "inset-ring-color": [{
        "inset-ring": g()
      }],
      /**
       * Text Shadow
       * @see https://tailwindcss.com/docs/text-shadow
       */
      "text-shadow": [{
        "text-shadow": ["none", H, dc, fc]
      }],
      /**
       * Text Shadow Color
       * @see https://tailwindcss.com/docs/text-shadow#setting-the-shadow-color
       */
      "text-shadow-color": [{
        "text-shadow": g()
      }],
      /**
       * Opacity
       * @see https://tailwindcss.com/docs/opacity
       */
      opacity: [{
        opacity: [ve, P, W]
      }],
      /**
       * Mix Blend Mode
       * @see https://tailwindcss.com/docs/mix-blend-mode
       */
      "mix-blend": [{
        "mix-blend": [...K(), "plus-darker", "plus-lighter"]
      }],
      /**
       * Background Blend Mode
       * @see https://tailwindcss.com/docs/background-blend-mode
       */
      "bg-blend": [{
        "bg-blend": K()
      }],
      /**
       * Mask Clip
       * @see https://tailwindcss.com/docs/mask-clip
       */
      "mask-clip": [{
        "mask-clip": ["border", "padding", "content", "fill", "stroke", "view"]
      }, "mask-no-clip"],
      /**
       * Mask Composite
       * @see https://tailwindcss.com/docs/mask-composite
       */
      "mask-composite": [{
        mask: ["add", "subtract", "intersect", "exclude"]
      }],
      /**
       * Mask Image
       * @see https://tailwindcss.com/docs/mask-image
       */
      "mask-image-linear-pos": [{
        "mask-linear": [ve]
      }],
      "mask-image-linear-from-pos": [{
        "mask-linear-from": V()
      }],
      "mask-image-linear-to-pos": [{
        "mask-linear-to": V()
      }],
      "mask-image-linear-from-color": [{
        "mask-linear-from": g()
      }],
      "mask-image-linear-to-color": [{
        "mask-linear-to": g()
      }],
      "mask-image-t-from-pos": [{
        "mask-t-from": V()
      }],
      "mask-image-t-to-pos": [{
        "mask-t-to": V()
      }],
      "mask-image-t-from-color": [{
        "mask-t-from": g()
      }],
      "mask-image-t-to-color": [{
        "mask-t-to": g()
      }],
      "mask-image-r-from-pos": [{
        "mask-r-from": V()
      }],
      "mask-image-r-to-pos": [{
        "mask-r-to": V()
      }],
      "mask-image-r-from-color": [{
        "mask-r-from": g()
      }],
      "mask-image-r-to-color": [{
        "mask-r-to": g()
      }],
      "mask-image-b-from-pos": [{
        "mask-b-from": V()
      }],
      "mask-image-b-to-pos": [{
        "mask-b-to": V()
      }],
      "mask-image-b-from-color": [{
        "mask-b-from": g()
      }],
      "mask-image-b-to-color": [{
        "mask-b-to": g()
      }],
      "mask-image-l-from-pos": [{
        "mask-l-from": V()
      }],
      "mask-image-l-to-pos": [{
        "mask-l-to": V()
      }],
      "mask-image-l-from-color": [{
        "mask-l-from": g()
      }],
      "mask-image-l-to-color": [{
        "mask-l-to": g()
      }],
      "mask-image-x-from-pos": [{
        "mask-x-from": V()
      }],
      "mask-image-x-to-pos": [{
        "mask-x-to": V()
      }],
      "mask-image-x-from-color": [{
        "mask-x-from": g()
      }],
      "mask-image-x-to-color": [{
        "mask-x-to": g()
      }],
      "mask-image-y-from-pos": [{
        "mask-y-from": V()
      }],
      "mask-image-y-to-pos": [{
        "mask-y-to": V()
      }],
      "mask-image-y-from-color": [{
        "mask-y-from": g()
      }],
      "mask-image-y-to-color": [{
        "mask-y-to": g()
      }],
      "mask-image-radial": [{
        "mask-radial": [P, W]
      }],
      "mask-image-radial-from-pos": [{
        "mask-radial-from": V()
      }],
      "mask-image-radial-to-pos": [{
        "mask-radial-to": V()
      }],
      "mask-image-radial-from-color": [{
        "mask-radial-from": g()
      }],
      "mask-image-radial-to-color": [{
        "mask-radial-to": g()
      }],
      "mask-image-radial-shape": [{
        mask: ["circle", "ellipse"]
      }],
      "mask-image-radial-size": [{
        "mask-radial": [{
          closest: ["side", "corner"],
          farthest: ["side", "corner"]
        }]
      }],
      "mask-image-radial-pos": [{
        "mask-radial-at": ze()
      }],
      "mask-image-conic-pos": [{
        "mask-conic": [ve]
      }],
      "mask-image-conic-from-pos": [{
        "mask-conic-from": V()
      }],
      "mask-image-conic-to-pos": [{
        "mask-conic-to": V()
      }],
      "mask-image-conic-from-color": [{
        "mask-conic-from": g()
      }],
      "mask-image-conic-to-color": [{
        "mask-conic-to": g()
      }],
      /**
       * Mask Mode
       * @see https://tailwindcss.com/docs/mask-mode
       */
      "mask-mode": [{
        mask: ["alpha", "luminance", "match"]
      }],
      /**
       * Mask Origin
       * @see https://tailwindcss.com/docs/mask-origin
       */
      "mask-origin": [{
        "mask-origin": ["border", "padding", "content", "fill", "stroke", "view"]
      }],
      /**
       * Mask Position
       * @see https://tailwindcss.com/docs/mask-position
       */
      "mask-position": [{
        mask: q()
      }],
      /**
       * Mask Repeat
       * @see https://tailwindcss.com/docs/mask-repeat
       */
      "mask-repeat": [{
        mask: G()
      }],
      /**
       * Mask Size
       * @see https://tailwindcss.com/docs/mask-size
       */
      "mask-size": [{
        mask: Y()
      }],
      /**
       * Mask Type
       * @see https://tailwindcss.com/docs/mask-type
       */
      "mask-type": [{
        "mask-type": ["alpha", "luminance"]
      }],
      /**
       * Mask Image
       * @see https://tailwindcss.com/docs/mask-image
       */
      "mask-image": [{
        mask: ["none", P, W]
      }],
      // ---------------
      // --- Filters ---
      // ---------------
      /**
       * Filter
       * @see https://tailwindcss.com/docs/filter
       */
      filter: [{
        filter: [
          // Deprecated since Tailwind CSS v3.0.0
          "",
          "none",
          P,
          W
        ]
      }],
      /**
       * Blur
       * @see https://tailwindcss.com/docs/blur
       */
      blur: [{
        blur: ie()
      }],
      /**
       * Brightness
       * @see https://tailwindcss.com/docs/brightness
       */
      brightness: [{
        brightness: [ve, P, W]
      }],
      /**
       * Contrast
       * @see https://tailwindcss.com/docs/contrast
       */
      contrast: [{
        contrast: [ve, P, W]
      }],
      /**
       * Drop Shadow
       * @see https://tailwindcss.com/docs/drop-shadow
       */
      "drop-shadow": [{
        "drop-shadow": [
          // Deprecated since Tailwind CSS v4.0.0
          "",
          "none",
          I,
          dc,
          fc
        ]
      }],
      /**
       * Drop Shadow Color
       * @see https://tailwindcss.com/docs/filter-drop-shadow#setting-the-shadow-color
       */
      "drop-shadow-color": [{
        "drop-shadow": g()
      }],
      /**
       * Grayscale
       * @see https://tailwindcss.com/docs/grayscale
       */
      grayscale: [{
        grayscale: ["", ve, P, W]
      }],
      /**
       * Hue Rotate
       * @see https://tailwindcss.com/docs/hue-rotate
       */
      "hue-rotate": [{
        "hue-rotate": [ve, P, W]
      }],
      /**
       * Invert
       * @see https://tailwindcss.com/docs/invert
       */
      invert: [{
        invert: ["", ve, P, W]
      }],
      /**
       * Saturate
       * @see https://tailwindcss.com/docs/saturate
       */
      saturate: [{
        saturate: [ve, P, W]
      }],
      /**
       * Sepia
       * @see https://tailwindcss.com/docs/sepia
       */
      sepia: [{
        sepia: ["", ve, P, W]
      }],
      /**
       * Backdrop Filter
       * @see https://tailwindcss.com/docs/backdrop-filter
       */
      "backdrop-filter": [{
        "backdrop-filter": [
          // Deprecated since Tailwind CSS v3.0.0
          "",
          "none",
          P,
          W
        ]
      }],
      /**
       * Backdrop Blur
       * @see https://tailwindcss.com/docs/backdrop-blur
       */
      "backdrop-blur": [{
        "backdrop-blur": ie()
      }],
      /**
       * Backdrop Brightness
       * @see https://tailwindcss.com/docs/backdrop-brightness
       */
      "backdrop-brightness": [{
        "backdrop-brightness": [ve, P, W]
      }],
      /**
       * Backdrop Contrast
       * @see https://tailwindcss.com/docs/backdrop-contrast
       */
      "backdrop-contrast": [{
        "backdrop-contrast": [ve, P, W]
      }],
      /**
       * Backdrop Grayscale
       * @see https://tailwindcss.com/docs/backdrop-grayscale
       */
      "backdrop-grayscale": [{
        "backdrop-grayscale": ["", ve, P, W]
      }],
      /**
       * Backdrop Hue Rotate
       * @see https://tailwindcss.com/docs/backdrop-hue-rotate
       */
      "backdrop-hue-rotate": [{
        "backdrop-hue-rotate": [ve, P, W]
      }],
      /**
       * Backdrop Invert
       * @see https://tailwindcss.com/docs/backdrop-invert
       */
      "backdrop-invert": [{
        "backdrop-invert": ["", ve, P, W]
      }],
      /**
       * Backdrop Opacity
       * @see https://tailwindcss.com/docs/backdrop-opacity
       */
      "backdrop-opacity": [{
        "backdrop-opacity": [ve, P, W]
      }],
      /**
       * Backdrop Saturate
       * @see https://tailwindcss.com/docs/backdrop-saturate
       */
      "backdrop-saturate": [{
        "backdrop-saturate": [ve, P, W]
      }],
      /**
       * Backdrop Sepia
       * @see https://tailwindcss.com/docs/backdrop-sepia
       */
      "backdrop-sepia": [{
        "backdrop-sepia": ["", ve, P, W]
      }],
      // --------------
      // --- Tables ---
      // --------------
      /**
       * Border Collapse
       * @see https://tailwindcss.com/docs/border-collapse
       */
      "border-collapse": [{
        border: ["collapse", "separate"]
      }],
      /**
       * Border Spacing
       * @see https://tailwindcss.com/docs/border-spacing
       */
      "border-spacing": [{
        "border-spacing": k()
      }],
      /**
       * Border Spacing X
       * @see https://tailwindcss.com/docs/border-spacing
       */
      "border-spacing-x": [{
        "border-spacing-x": k()
      }],
      /**
       * Border Spacing Y
       * @see https://tailwindcss.com/docs/border-spacing
       */
      "border-spacing-y": [{
        "border-spacing-y": k()
      }],
      /**
       * Table Layout
       * @see https://tailwindcss.com/docs/table-layout
       */
      "table-layout": [{
        table: ["auto", "fixed"]
      }],
      /**
       * Caption Side
       * @see https://tailwindcss.com/docs/caption-side
       */
      caption: [{
        caption: ["top", "bottom"]
      }],
      // ---------------------------------
      // --- Transitions and Animation ---
      // ---------------------------------
      /**
       * Transition Property
       * @see https://tailwindcss.com/docs/transition-property
       */
      transition: [{
        transition: ["", "all", "colors", "opacity", "shadow", "transform", "none", P, W]
      }],
      /**
       * Transition Behavior
       * @see https://tailwindcss.com/docs/transition-behavior
       */
      "transition-behavior": [{
        transition: ["normal", "discrete"]
      }],
      /**
       * Transition Duration
       * @see https://tailwindcss.com/docs/transition-duration
       */
      duration: [{
        duration: [ve, "initial", P, W]
      }],
      /**
       * Transition Timing Function
       * @see https://tailwindcss.com/docs/transition-timing-function
       */
      ease: [{
        ease: ["linear", "initial", se, P, W]
      }],
      /**
       * Transition Delay
       * @see https://tailwindcss.com/docs/transition-delay
       */
      delay: [{
        delay: [ve, P, W]
      }],
      /**
       * Animation
       * @see https://tailwindcss.com/docs/animation
       */
      animate: [{
        animate: ["none", ee, P, W]
      }],
      // ------------------
      // --- Transforms ---
      // ------------------
      /**
       * Backface Visibility
       * @see https://tailwindcss.com/docs/backface-visibility
       */
      backface: [{
        backface: ["hidden", "visible"]
      }],
      /**
       * Perspective
       * @see https://tailwindcss.com/docs/perspective
       */
      perspective: [{
        perspective: [re, P, W]
      }],
      /**
       * Perspective Origin
       * @see https://tailwindcss.com/docs/perspective-origin
       */
      "perspective-origin": [{
        "perspective-origin": Ee()
      }],
      /**
       * Rotate
       * @see https://tailwindcss.com/docs/rotate
       */
      rotate: [{
        rotate: J()
      }],
      /**
       * Rotate X
       * @see https://tailwindcss.com/docs/rotate
       */
      "rotate-x": [{
        "rotate-x": J()
      }],
      /**
       * Rotate Y
       * @see https://tailwindcss.com/docs/rotate
       */
      "rotate-y": [{
        "rotate-y": J()
      }],
      /**
       * Rotate Z
       * @see https://tailwindcss.com/docs/rotate
       */
      "rotate-z": [{
        "rotate-z": J()
      }],
      /**
       * Scale
       * @see https://tailwindcss.com/docs/scale
       */
      scale: [{
        scale: ne()
      }],
      /**
       * Scale X
       * @see https://tailwindcss.com/docs/scale
       */
      "scale-x": [{
        "scale-x": ne()
      }],
      /**
       * Scale Y
       * @see https://tailwindcss.com/docs/scale
       */
      "scale-y": [{
        "scale-y": ne()
      }],
      /**
       * Scale Z
       * @see https://tailwindcss.com/docs/scale
       */
      "scale-z": [{
        "scale-z": ne()
      }],
      /**
       * Scale 3D
       * @see https://tailwindcss.com/docs/scale
       */
      "scale-3d": ["scale-3d"],
      /**
       * Skew
       * @see https://tailwindcss.com/docs/skew
       */
      skew: [{
        skew: Le()
      }],
      /**
       * Skew X
       * @see https://tailwindcss.com/docs/skew
       */
      "skew-x": [{
        "skew-x": Le()
      }],
      /**
       * Skew Y
       * @see https://tailwindcss.com/docs/skew
       */
      "skew-y": [{
        "skew-y": Le()
      }],
      /**
       * Transform
       * @see https://tailwindcss.com/docs/transform
       */
      transform: [{
        transform: [P, W, "", "none", "gpu", "cpu"]
      }],
      /**
       * Transform Origin
       * @see https://tailwindcss.com/docs/transform-origin
       */
      "transform-origin": [{
        origin: Ee()
      }],
      /**
       * Transform Style
       * @see https://tailwindcss.com/docs/transform-style
       */
      "transform-style": [{
        transform: ["3d", "flat"]
      }],
      /**
       * Translate
       * @see https://tailwindcss.com/docs/translate
       */
      translate: [{
        translate: kt()
      }],
      /**
       * Translate X
       * @see https://tailwindcss.com/docs/translate
       */
      "translate-x": [{
        "translate-x": kt()
      }],
      /**
       * Translate Y
       * @see https://tailwindcss.com/docs/translate
       */
      "translate-y": [{
        "translate-y": kt()
      }],
      /**
       * Translate Z
       * @see https://tailwindcss.com/docs/translate
       */
      "translate-z": [{
        "translate-z": kt()
      }],
      /**
       * Translate None
       * @see https://tailwindcss.com/docs/translate
       */
      "translate-none": ["translate-none"],
      /**
       * Zoom
       * @see https://tailwindcss.com/docs/zoom
       */
      zoom: [{
        zoom: [hl, P, W]
      }],
      // ---------------------
      // --- Interactivity ---
      // ---------------------
      /**
       * Accent Color
       * @see https://tailwindcss.com/docs/accent-color
       */
      accent: [{
        accent: g()
      }],
      /**
       * Appearance
       * @see https://tailwindcss.com/docs/appearance
       */
      appearance: [{
        appearance: ["none", "auto"]
      }],
      /**
       * Caret Color
       * @see https://tailwindcss.com/docs/just-in-time-mode#caret-color-utilities
       */
      "caret-color": [{
        caret: g()
      }],
      /**
       * Color Scheme
       * @see https://tailwindcss.com/docs/color-scheme
       */
      "color-scheme": [{
        scheme: ["normal", "dark", "light", "light-dark", "only-dark", "only-light"]
      }],
      /**
       * Cursor
       * @see https://tailwindcss.com/docs/cursor
       */
      cursor: [{
        cursor: ["auto", "default", "pointer", "wait", "text", "move", "help", "not-allowed", "none", "context-menu", "progress", "cell", "crosshair", "vertical-text", "alias", "copy", "no-drop", "grab", "grabbing", "all-scroll", "col-resize", "row-resize", "n-resize", "e-resize", "s-resize", "w-resize", "ne-resize", "nw-resize", "se-resize", "sw-resize", "ew-resize", "ns-resize", "nesw-resize", "nwse-resize", "zoom-in", "zoom-out", P, W]
      }],
      /**
       * Field Sizing
       * @see https://tailwindcss.com/docs/field-sizing
       */
      "field-sizing": [{
        "field-sizing": ["fixed", "content"]
      }],
      /**
       * Pointer Events
       * @see https://tailwindcss.com/docs/pointer-events
       */
      "pointer-events": [{
        "pointer-events": ["auto", "none"]
      }],
      /**
       * Resize
       * @see https://tailwindcss.com/docs/resize
       */
      resize: [{
        resize: ["none", "", "y", "x"]
      }],
      /**
       * Scroll Behavior
       * @see https://tailwindcss.com/docs/scroll-behavior
       */
      "scroll-behavior": [{
        scroll: ["auto", "smooth"]
      }],
      /**
       * Scrollbar Thumb Color
       * @see https://tailwindcss.com/docs/scrollbar-color
       */
      "scrollbar-thumb-color": [{
        "scrollbar-thumb": g()
      }],
      /**
       * Scrollbar Track Color
       * @see https://tailwindcss.com/docs/scrollbar-color
       */
      "scrollbar-track-color": [{
        "scrollbar-track": g()
      }],
      /**
       * Scrollbar Gutter
       * @see https://tailwindcss.com/docs/scrollbar-gutter
       */
      "scrollbar-gutter": [{
        "scrollbar-gutter": ["auto", "stable", "both"]
      }],
      /**
       * Scrollbar Width
       * @see https://tailwindcss.com/docs/scrollbar-width
       */
      "scrollbar-w": [{
        scrollbar: ["auto", "thin", "none"]
      }],
      /**
       * Scroll Margin
       * @see https://tailwindcss.com/docs/scroll-margin
       */
      "scroll-m": [{
        "scroll-m": k()
      }],
      /**
       * Scroll Margin Inline
       * @see https://tailwindcss.com/docs/scroll-margin
       */
      "scroll-mx": [{
        "scroll-mx": k()
      }],
      /**
       * Scroll Margin Block
       * @see https://tailwindcss.com/docs/scroll-margin
       */
      "scroll-my": [{
        "scroll-my": k()
      }],
      /**
       * Scroll Margin Inline Start
       * @see https://tailwindcss.com/docs/scroll-margin
       */
      "scroll-ms": [{
        "scroll-ms": k()
      }],
      /**
       * Scroll Margin Inline End
       * @see https://tailwindcss.com/docs/scroll-margin
       */
      "scroll-me": [{
        "scroll-me": k()
      }],
      /**
       * Scroll Margin Block Start
       * @see https://tailwindcss.com/docs/scroll-margin
       */
      "scroll-mbs": [{
        "scroll-mbs": k()
      }],
      /**
       * Scroll Margin Block End
       * @see https://tailwindcss.com/docs/scroll-margin
       */
      "scroll-mbe": [{
        "scroll-mbe": k()
      }],
      /**
       * Scroll Margin Top
       * @see https://tailwindcss.com/docs/scroll-margin
       */
      "scroll-mt": [{
        "scroll-mt": k()
      }],
      /**
       * Scroll Margin Right
       * @see https://tailwindcss.com/docs/scroll-margin
       */
      "scroll-mr": [{
        "scroll-mr": k()
      }],
      /**
       * Scroll Margin Bottom
       * @see https://tailwindcss.com/docs/scroll-margin
       */
      "scroll-mb": [{
        "scroll-mb": k()
      }],
      /**
       * Scroll Margin Left
       * @see https://tailwindcss.com/docs/scroll-margin
       */
      "scroll-ml": [{
        "scroll-ml": k()
      }],
      /**
       * Scroll Padding
       * @see https://tailwindcss.com/docs/scroll-padding
       */
      "scroll-p": [{
        "scroll-p": k()
      }],
      /**
       * Scroll Padding Inline
       * @see https://tailwindcss.com/docs/scroll-padding
       */
      "scroll-px": [{
        "scroll-px": k()
      }],
      /**
       * Scroll Padding Block
       * @see https://tailwindcss.com/docs/scroll-padding
       */
      "scroll-py": [{
        "scroll-py": k()
      }],
      /**
       * Scroll Padding Inline Start
       * @see https://tailwindcss.com/docs/scroll-padding
       */
      "scroll-ps": [{
        "scroll-ps": k()
      }],
      /**
       * Scroll Padding Inline End
       * @see https://tailwindcss.com/docs/scroll-padding
       */
      "scroll-pe": [{
        "scroll-pe": k()
      }],
      /**
       * Scroll Padding Block Start
       * @see https://tailwindcss.com/docs/scroll-padding
       */
      "scroll-pbs": [{
        "scroll-pbs": k()
      }],
      /**
       * Scroll Padding Block End
       * @see https://tailwindcss.com/docs/scroll-padding
       */
      "scroll-pbe": [{
        "scroll-pbe": k()
      }],
      /**
       * Scroll Padding Top
       * @see https://tailwindcss.com/docs/scroll-padding
       */
      "scroll-pt": [{
        "scroll-pt": k()
      }],
      /**
       * Scroll Padding Right
       * @see https://tailwindcss.com/docs/scroll-padding
       */
      "scroll-pr": [{
        "scroll-pr": k()
      }],
      /**
       * Scroll Padding Bottom
       * @see https://tailwindcss.com/docs/scroll-padding
       */
      "scroll-pb": [{
        "scroll-pb": k()
      }],
      /**
       * Scroll Padding Left
       * @see https://tailwindcss.com/docs/scroll-padding
       */
      "scroll-pl": [{
        "scroll-pl": k()
      }],
      /**
       * Scroll Snap Align
       * @see https://tailwindcss.com/docs/scroll-snap-align
       */
      "snap-align": [{
        snap: ["start", "end", "center", "align-none"]
      }],
      /**
       * Scroll Snap Stop
       * @see https://tailwindcss.com/docs/scroll-snap-stop
       */
      "snap-stop": [{
        snap: ["normal", "always"]
      }],
      /**
       * Scroll Snap Type
       * @see https://tailwindcss.com/docs/scroll-snap-type
       */
      "snap-type": [{
        snap: ["none", "x", "y", "both"]
      }],
      /**
       * Scroll Snap Type Strictness
       * @see https://tailwindcss.com/docs/scroll-snap-type
       */
      "snap-strictness": [{
        snap: ["mandatory", "proximity"]
      }],
      /**
       * Touch Action
       * @see https://tailwindcss.com/docs/touch-action
       */
      touch: [{
        touch: ["auto", "none", "manipulation"]
      }],
      /**
       * Touch Action X
       * @see https://tailwindcss.com/docs/touch-action
       */
      "touch-x": [{
        "touch-pan": ["x", "left", "right"]
      }],
      /**
       * Touch Action Y
       * @see https://tailwindcss.com/docs/touch-action
       */
      "touch-y": [{
        "touch-pan": ["y", "up", "down"]
      }],
      /**
       * Touch Action Pinch Zoom
       * @see https://tailwindcss.com/docs/touch-action
       */
      "touch-pz": ["touch-pinch-zoom"],
      /**
       * User Select
       * @see https://tailwindcss.com/docs/user-select
       */
      select: [{
        select: ["none", "text", "all", "auto"]
      }],
      /**
       * Will Change
       * @see https://tailwindcss.com/docs/will-change
       */
      "will-change": [{
        "will-change": ["auto", "scroll", "contents", "transform", P, W]
      }],
      // -----------
      // --- SVG ---
      // -----------
      /**
       * Fill
       * @see https://tailwindcss.com/docs/fill
       */
      fill: [{
        fill: ["none", ...g()]
      }],
      /**
       * Stroke Width
       * @see https://tailwindcss.com/docs/stroke-width
       */
      "stroke-w": [{
        stroke: [ve, Ra, jn, Bp]
      }],
      /**
       * Stroke
       * @see https://tailwindcss.com/docs/stroke
       */
      stroke: [{
        stroke: ["none", ...g()]
      }],
      // ---------------------
      // --- Accessibility ---
      // ---------------------
      /**
       * Forced Color Adjust
       * @see https://tailwindcss.com/docs/forced-color-adjust
       */
      "forced-color-adjust": [{
        "forced-color-adjust": ["auto", "none"]
      }]
    },
    conflictingClassGroups: {
      "container-named": ["container-type"],
      overflow: ["overflow-x", "overflow-y"],
      overscroll: ["overscroll-x", "overscroll-y"],
      inset: ["inset-x", "inset-y", "inset-bs", "inset-be", "start", "end", "top", "right", "bottom", "left"],
      "inset-x": ["start", "end", "right", "left"],
      "inset-y": ["inset-bs", "inset-be", "top", "bottom"],
      flex: ["basis", "grow", "shrink"],
      gap: ["gap-x", "gap-y"],
      "place-content": ["align-content", "justify-content"],
      "place-items": ["align-items", "justify-items"],
      "place-self": ["align-self", "justify-self"],
      p: ["px", "py", "ps", "pe", "pbs", "pbe", "pt", "pr", "pb", "pl"],
      px: ["ps", "pe", "pr", "pl"],
      py: ["pbs", "pbe", "pt", "pb"],
      m: ["mx", "my", "ms", "me", "mbs", "mbe", "mt", "mr", "mb", "ml"],
      mx: ["ms", "me", "mr", "ml"],
      my: ["mbs", "mbe", "mt", "mb"],
      size: ["w", "h"],
      "fvn-normal": ["fvn-ordinal", "fvn-slashed-zero", "fvn-figure", "fvn-spacing", "fvn-fraction"],
      "fvn-ordinal": ["fvn-normal"],
      "fvn-slashed-zero": ["fvn-normal"],
      "fvn-figure": ["fvn-normal"],
      "fvn-spacing": ["fvn-normal"],
      "fvn-fraction": ["fvn-normal"],
      "line-clamp": ["display", "overflow"],
      // Tailwind emits these utilities after `sr-only`, so keeping an earlier `relative` or `p-4` undoes the hide. Removing them is safe because `not-sr-only` resets the same properties when the element is revealed.
      // Border width and min/max sizes stay independent because `not-sr-only` doesn't reset them, so they still apply once the element is revealed. While hidden they don't undo the hide: the element is absolutely positioned and clipped away.
      // `not-sr-only` only conflicts with `sr-only`: Tailwind emits these utilities after it too, so an earlier `relative` or `p-4` is meant to apply once the element is visible.
      sr: ["not-sr", "position", "size", "w", "h", "p", "px", "py", "ps", "pe", "pbs", "pbe", "pt", "pr", "pb", "pl", "m", "mx", "my", "ms", "me", "mbs", "mbe", "mt", "mr", "mb", "ml", "overflow", "overflow-x", "overflow-y", "whitespace"],
      "not-sr": ["sr"],
      rounded: ["rounded-s", "rounded-e", "rounded-t", "rounded-r", "rounded-b", "rounded-l", "rounded-ss", "rounded-se", "rounded-ee", "rounded-es", "rounded-tl", "rounded-tr", "rounded-br", "rounded-bl"],
      "rounded-s": ["rounded-ss", "rounded-es"],
      "rounded-e": ["rounded-se", "rounded-ee"],
      "rounded-t": ["rounded-tl", "rounded-tr"],
      "rounded-r": ["rounded-tr", "rounded-br"],
      "rounded-b": ["rounded-br", "rounded-bl"],
      "rounded-l": ["rounded-tl", "rounded-bl"],
      "border-spacing": ["border-spacing-x", "border-spacing-y"],
      "border-w": ["border-w-x", "border-w-y", "border-w-s", "border-w-e", "border-w-bs", "border-w-be", "border-w-t", "border-w-r", "border-w-b", "border-w-l"],
      "border-w-x": ["border-w-s", "border-w-e", "border-w-r", "border-w-l"],
      "border-w-y": ["border-w-bs", "border-w-be", "border-w-t", "border-w-b"],
      "border-color": ["border-color-x", "border-color-y", "border-color-s", "border-color-e", "border-color-bs", "border-color-be", "border-color-t", "border-color-r", "border-color-b", "border-color-l"],
      "border-color-x": ["border-color-s", "border-color-e", "border-color-r", "border-color-l"],
      "border-color-y": ["border-color-bs", "border-color-be", "border-color-t", "border-color-b"],
      "mask-image-x-from-pos": ["mask-image-r-from-pos", "mask-image-l-from-pos"],
      "mask-image-x-to-pos": ["mask-image-r-to-pos", "mask-image-l-to-pos"],
      "mask-image-x-from-color": ["mask-image-r-from-color", "mask-image-l-from-color"],
      "mask-image-x-to-color": ["mask-image-r-to-color", "mask-image-l-to-color"],
      "mask-image-y-from-pos": ["mask-image-t-from-pos", "mask-image-b-from-pos"],
      "mask-image-y-to-pos": ["mask-image-t-to-pos", "mask-image-b-to-pos"],
      "mask-image-y-from-color": ["mask-image-t-from-color", "mask-image-b-from-color"],
      "mask-image-y-to-color": ["mask-image-t-to-color", "mask-image-b-to-color"],
      translate: ["translate-x", "translate-y", "translate-none"],
      "translate-none": ["translate", "translate-x", "translate-y", "translate-z"],
      "scroll-m": ["scroll-mx", "scroll-my", "scroll-ms", "scroll-me", "scroll-mbs", "scroll-mbe", "scroll-mt", "scroll-mr", "scroll-mb", "scroll-ml"],
      "scroll-mx": ["scroll-ms", "scroll-me", "scroll-mr", "scroll-ml"],
      "scroll-my": ["scroll-mbs", "scroll-mbe", "scroll-mt", "scroll-mb"],
      "scroll-p": ["scroll-px", "scroll-py", "scroll-ps", "scroll-pe", "scroll-pbs", "scroll-pbe", "scroll-pt", "scroll-pr", "scroll-pb", "scroll-pl"],
      "scroll-px": ["scroll-ps", "scroll-pe", "scroll-pr", "scroll-pl"],
      "scroll-py": ["scroll-pbs", "scroll-pbe", "scroll-pt", "scroll-pb"],
      touch: ["touch-x", "touch-y", "touch-pz"],
      "touch-x": ["touch"],
      "touch-y": ["touch"],
      "touch-pz": ["touch"]
    },
    conflictingClassGroupModifiers: {
      // Only a font size with a line-height modifier like `text-lg/7` sets `line-height` directly. Without a modifier, font sizes don't conflict with `leading-*`: arbitrary ones only set `font-size`, and the theme ones set `line-height: var(--tw-leading, …)`, so an earlier `leading-*` keeps applying in Tailwind's CSS.
      "font-size": ["leading"]
    },
    postfixLookupClassGroups: ["container-type"],
    orderSensitiveModifiers: ["*", "**", "after", "backdrop", "before", "details-content", "file", "first-letter", "first-line", "marker", "placeholder", "selection"]
  };
}, $p = /* @__PURE__ */ xp(Ip);
function Fe(...c) {
  return $p(Bv(c));
}
var Fp = Object.defineProperty, zs = (c, i) => Fp(c, "name", { value: i, configurable: !0 });
function bs(c, i) {
  if (typeof c == "function")
    return c(i);
  c != null && (c.current = i);
}
zs(bs, "setRef");
function tg(...c) {
  return (i) => {
    let f = !1;
    const r = c.map((b) => {
      const T = bs(b, i);
      return !f && typeof T == "function" && (f = !0), T;
    });
    if (f)
      return () => {
        for (let b = 0; b < r.length; b++) {
          const T = r[b];
          typeof T == "function" ? T() : bs(c[b], null);
        }
      };
  };
}
zs(tg, "composeRefs");
function xc(...c) {
  return L.useCallback(tg(...c), c);
}
zs(xc, "useComposedRefs");
var Wp = Object.defineProperty, Ht = (c, i) => Wp(c, "name", { value: i, configurable: !0 });
// @__NO_SIDE_EFFECTS__
function Cs(c) {
  const i = L.forwardRef((f, r) => {
    let { children: b, ...T } = f, C = null, R = !1;
    const j = [];
    b = cg(b), L.Children.forEach(b, (H) => {
      if (ug(H)) {
        R = !0;
        const I = H;
        let $ = "child" in I.props ? I.props.child : I.props.children;
        for (; As($) && typeof yc == "function"; )
          $ = yc($._payload);
        C = t1(I, $), j.push(C?.props?.children);
      } else
        j.push(H);
    }), C ? C = L.cloneElement(C, void 0, j) : (
      // A `Slottable` was found but it didn't resolve to a single element (e.g.
      // it wrapped multiple elements, text, or a render-prop `child` that
      // wasn't an element). Don't fall back to treating the `Slottable` wrapper
      // itself as the slot target — throw a descriptive error below instead.
      !R && L.Children.count(b) === 1 && L.isValidElement(b) && (C = b)
    );
    const O = C ? ag(C) : void 0, U = xc(r, O);
    if (!C) {
      if (b || b === 0)
        throw new Error(
          R ? a1(c) : n1(c)
        );
      return b;
    }
    const p = ng(T, C.props ?? {});
    return C.type !== L.Fragment && (p.ref = r ? U : O), L.cloneElement(C, p);
  });
  return i.displayName = `${c}.Slot`, i;
}
Ht(Cs, "createSlot");
var Pp = /* @__PURE__ */ Cs("Slot"), lg = /* @__PURE__ */ Symbol.for("radix.slottable");
// @__NO_SIDE_EFFECTS__
function e1(c) {
  const i = /* @__PURE__ */ Ht((f) => "child" in f ? f.children(f.child) : f.children, "Slottable");
  return i.displayName = `${c}.Slottable`, i.__radixId = lg, i;
}
Ht(e1, "createSlottable");
var t1 = /* @__PURE__ */ Ht((c, i) => "child" in c.props ? L.isValidElement(i) ? L.cloneElement(i, void 0, c.props.children(i.props.children)) : null : L.isValidElement(i) ? i : null, "getSlottableElementFromSlottable");
function ng(c, i) {
  const f = { ...i };
  for (const r in i) {
    const b = c[r], T = i[r];
    /^on[A-Z]/.test(r) ? b && T ? f[r] = (...R) => {
      const j = T(...R);
      return b(...R), j;
    } : b && (f[r] = b) : r === "style" ? f[r] = { ...b, ...T } : r === "className" ? f[r] = [b, T].filter(Boolean).join(" ") : r === "aria-describedby" && (f[r] = og(T, b));
  }
  return { ...c, ...f };
}
Ht(ng, "mergeProps");
function ag(c) {
  let i = Object.getOwnPropertyDescriptor(c.props, "ref")?.get, f = i && "isReactWarning" in i && i.isReactWarning;
  return f ? c.ref : (i = Object.getOwnPropertyDescriptor(c, "ref")?.get, f = i && "isReactWarning" in i && i.isReactWarning, f ? c.props.ref : c.props.ref || c.ref);
}
Ht(ag, "getElementRef");
function ug(c) {
  return L.isValidElement(c) && typeof c.type == "function" && "__radixId" in c.type && c.type.__radixId === lg;
}
Ht(ug, "isSlottable");
var l1 = /* @__PURE__ */ Symbol.for("react.lazy");
function As(c) {
  return c != null && typeof c == "object" && "$$typeof" in c && c.$$typeof === l1 && "_payload" in c && ig(c._payload);
}
Ht(As, "isLazyComponent");
function ig(c) {
  return typeof c == "object" && c !== null && "then" in c;
}
Ht(ig, "isPromiseLike");
function cg(c) {
  let i = c;
  for (; As(i) && typeof yc == "function"; )
    i = yc(i._payload);
  return i;
}
Ht(cg, "useUnwrappedLazy");
function og(...c) {
  const i = /* @__PURE__ */ new Set();
  for (const f of c)
    if (typeof f == "string")
      for (const r of String(f).trim().split(/\s+/))
        r && i.add(r);
  return i.size > 0 ? Array.from(i).join(" ") : void 0;
}
Ht(og, "concatAriaDescribedby");
var n1 = /* @__PURE__ */ Ht((c) => `${c} failed to slot onto its children. Expected a single React element child or \`Slottable\`.`, "createSlotError"), a1 = /* @__PURE__ */ Ht((c) => `${c} failed to slot onto its \`Slottable\`. Expected \`Slottable\` to receive a single React element child.`, "createSlottableError"), yc = Ec[" use ".trim().toString()];
const Sv = (c) => typeof c == "boolean" ? `${c}` : c === 0 ? "0" : c, Ev = Bv, Ns = (c, i) => (f) => {
  var r;
  if (i?.variants == null) return Ev(c, f?.class, f?.className);
  const { variants: b, defaultVariants: T } = i, C = Object.keys(b).map((O) => {
    const U = f?.[O], p = T?.[O];
    if (U === null) return null;
    const H = Sv(U) || Sv(p);
    return b[O][H];
  }), R = f && Object.entries(f).reduce((O, U) => {
    let [p, H] = U;
    return H === void 0 || (O[p] = H), O;
  }, {}), j = i == null || (r = i.compoundVariants) === null || r === void 0 ? void 0 : r.reduce((O, U) => {
    let { class: p, className: H, ...I } = U;
    return Object.entries(I).every(($) => {
      let [re, Q] = $;
      return Array.isArray(Q) ? Q.includes({
        ...T,
        ...R
      }[re]) : {
        ...T,
        ...R
      }[re] === Q;
    }) ? [
      ...O,
      p,
      H
    ] : O;
  }, []);
  return Ev(c, C, j, f?.class, f?.className);
}, u1 = Ns(
  "inline-flex min-h-11 items-center justify-center gap-2 whitespace-nowrap rounded-full px-6 text-[15px] font-medium transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:pointer-events-none disabled:opacity-60",
  {
    variants: {
      variant: {
        default: "bg-brand-gradient text-primary-foreground shadow-sm hover:brightness-110",
        outline: "border border-primary bg-background text-primary hover:bg-accent",
        ghost: "text-foreground hover:bg-accent",
        link: "text-primary underline-offset-4 hover:underline"
      },
      size: {
        default: "h-12",
        icon: "h-12 w-12 px-0"
      }
    },
    defaultVariants: { variant: "default", size: "default" }
  }
), Hn = L.forwardRef(
  ({ className: c, variant: i, size: f, asChild: r = !1, ...b }, T) => {
    const C = r ? Pp : "button";
    return /* @__PURE__ */ w.jsx(C, { ref: T, className: Fe(u1({ variant: i, size: f }), c), ...b });
  }
);
Hn.displayName = "Button";
const hc = L.forwardRef(({ className: c, type: i, ...f }, r) => /* @__PURE__ */ w.jsx(
  "input",
  {
    ref: r,
    type: i,
    className: Fe(
      "block h-11 w-full rounded-xl border border-input bg-background px-4 text-base text-foreground placeholder:text-placeholder focus-visible:border-ring focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-ring/40 disabled:cursor-not-allowed disabled:opacity-60 aria-[invalid=true]:border-destructive aria-[invalid=true]:focus-visible:outline-destructive sm:text-[15px]",
      c
    ),
    ...f
  }
));
hc.displayName = "Input";
var i1 = Nv(), c1 = Object.defineProperty, o1 = (c, i) => c1(c, "name", { value: i, configurable: !0 }), r1 = [
  "a",
  "button",
  "div",
  "form",
  "h2",
  "h3",
  "img",
  "input",
  "label",
  "li",
  "nav",
  "ol",
  "p",
  "select",
  "span",
  "svg",
  "ul"
], Tc = r1.reduce((c, i) => {
  const f = /* @__PURE__ */ Cs(`Primitive.${i}`), r = L.forwardRef((b, T) => {
    const { asChild: C, ...R } = b, j = C ? f : i;
    return typeof window < "u" && (window[/* @__PURE__ */ Symbol.for("radix-ui")] = !0), /* @__PURE__ */ w.jsx(j, { ...R, ref: T });
  });
  return r.displayName = `Primitive.${i}`, { ...c, [i]: r };
}, {});
function s1(c, i) {
  c && i1.flushSync(() => c.dispatchEvent(i));
}
o1(s1, "dispatchDiscreteCustomEvent");
var f1 = Object.defineProperty, d1 = (c, i) => f1(c, "name", { value: i, configurable: !0 }), m1 = /* @__PURE__ */ L.forwardRef(
  /* @__PURE__ */ d1(function(i, f) {
    return /* @__PURE__ */ w.jsx(
      Tc.label,
      {
        ...i,
        ref: f,
        onMouseDown: (r) => {
          r.target.closest("button, input, select, textarea") || (i.onMouseDown?.(r), !r.defaultPrevented && r.detail > 1 && r.preventDefault());
        }
      }
    );
  }, "Label")
);
const vc = L.forwardRef(({ className: c, ...i }, f) => /* @__PURE__ */ w.jsx(m1, { ref: f, className: Fe("block text-sm font-medium text-foreground", c), ...i }));
vc.displayName = "Label";
const h1 = L.forwardRef(
  ({ className: c, ...i }, f) => /* @__PURE__ */ w.jsx("div", { ref: f, className: Fe("rounded-[28px] border border-border bg-card text-card-foreground shadow-card", c), ...i })
);
h1.displayName = "Card";
const v1 = L.forwardRef(
  ({ className: c, ...i }, f) => /* @__PURE__ */ w.jsx("div", { ref: f, className: Fe("flex flex-col gap-1.5 p-6 pb-0", c), ...i })
);
v1.displayName = "CardHeader";
const g1 = L.forwardRef(
  ({ className: c, ...i }, f) => /* @__PURE__ */ w.jsx("h1", { ref: f, className: Fe("text-2xl font-semibold leading-tight tracking-tight", c), ...i })
);
g1.displayName = "CardTitle";
const y1 = L.forwardRef(
  ({ className: c, ...i }, f) => /* @__PURE__ */ w.jsx("p", { ref: f, className: Fe("text-sm text-muted-foreground", c), ...i })
);
y1.displayName = "CardDescription";
const b1 = L.forwardRef(
  ({ className: c, ...i }, f) => /* @__PURE__ */ w.jsx("div", { ref: f, className: Fe("p-6", c), ...i })
);
b1.displayName = "CardContent";
const p1 = L.forwardRef(
  ({ className: c, ...i }, f) => /* @__PURE__ */ w.jsx("div", { ref: f, className: Fe("flex items-center p-6 pt-0", c), ...i })
);
p1.displayName = "CardFooter";
const S1 = Ns("flex gap-3 rounded-xl border p-3.5 text-sm [&>svg]:mt-0.5 [&>svg]:h-4 [&>svg]:w-4 [&>svg]:shrink-0", {
  variants: {
    variant: {
      error: "border-destructive-border bg-destructive-soft text-destructive",
      success: "border-success-border bg-success-soft text-success",
      info: "border-info-border bg-info-soft text-info",
      warning: "border-warning-border bg-warning-soft text-warning"
    }
  },
  defaultVariants: { variant: "info" }
}), E1 = L.forwardRef(({ className: c, variant: i, ...f }, r) => /* @__PURE__ */ w.jsx(
  "div",
  {
    ref: r,
    role: i === "error" ? "alert" : "status",
    className: Fe(S1({ variant: i }), c),
    ...f
  }
));
E1.displayName = "Alert";
const x1 = L.forwardRef(
  ({ className: c, ...i }, f) => /* @__PURE__ */ w.jsx("div", { ref: f, className: Fe("min-w-0 flex-1", c), ...i })
);
x1.displayName = "AlertDescription";
var T1 = Object.defineProperty, Kt = (c, i) => T1(c, "name", { value: i, configurable: !0 });
// @__NO_SIDE_EFFECTS__
function _1(c, i) {
  const f = L.createContext(i);
  f.displayName = c + "Context";
  const r = /* @__PURE__ */ Kt((T) => {
    const { children: C, ...R } = T, j = L.useMemo(() => R, Object.values(R));
    return /* @__PURE__ */ w.jsx(f.Provider, { value: j, children: C });
  }, "Provider");
  r.displayName = c + "Provider";
  function b(T, C = {}) {
    const { optional: R = !1 } = C, j = L.useContext(f);
    if (j) return j;
    if (i !== void 0) return i;
    if (!R)
      throw new Error(`\`${T}\` must be used within \`${c}\``);
  }
  return Kt(b, "useContext"), [r, b];
}
Kt(_1, "createContext");
// @__NO_SIDE_EFFECTS__
function rg(c, i = []) {
  let f = [];
  function r(T, C) {
    const R = L.createContext(C);
    R.displayName = T + "Context";
    const j = f.length;
    f = [...f, C];
    const O = /* @__PURE__ */ Kt((p) => {
      const { scope: H, children: I, ...$ } = p, re = H?.[c]?.[j] || R, Q = L.useMemo(() => $, Object.values($));
      return /* @__PURE__ */ w.jsx(re.Provider, { value: Q, children: I });
    }, "Provider");
    O.displayName = T + "Provider";
    function U(p, H, I = {}) {
      const { optional: $ = !1 } = I, re = H?.[c]?.[j] || R, Q = L.useContext(re);
      if (Q) return Q;
      if (C !== void 0) return C;
      if (!$)
        throw new Error(`\`${p}\` must be used within \`${T}\``);
    }
    return Kt(U, "useContext"), [O, U];
  }
  Kt(r, "createContext");
  const b = /* @__PURE__ */ Kt(() => {
    const T = f.map((C) => L.createContext(C));
    return /* @__PURE__ */ Kt(function(R) {
      const j = R?.[c] || T;
      return L.useMemo(
        () => ({ [`__scope${c}`]: { ...R, [c]: j } }),
        [R, j]
      );
    }, "useScope");
  }, "createScope");
  return b.scopeName = c, [r, sg(b, ...i)];
}
Kt(rg, "createContextScope");
function sg(...c) {
  const i = c[0];
  if (c.length === 1) return i;
  const f = /* @__PURE__ */ Kt(() => {
    const r = c.map((b) => ({
      useScope: b(),
      scopeName: b.scopeName
    }));
    return /* @__PURE__ */ Kt(function(T) {
      const C = r.reduce((R, { useScope: j, scopeName: O }) => {
        const p = j(T)[`__scope${O}`];
        return { ...R, ...p };
      }, {});
      return L.useMemo(() => ({ [`__scope${i.scopeName}`]: C }), [C]);
    }, "useComposedScopes");
  }, "createScope");
  return f.scopeName = i.scopeName, f;
}
Kt(sg, "composeContextScopes");
var z1 = Object.defineProperty, Ma = (c, i) => z1(c, "name", { value: i, configurable: !0 }), fg = !!(typeof window < "u" && window.document && window.document.createElement);
function bc(c, i, { checkForDefaultPrevented: f = !0 } = {}) {
  return /* @__PURE__ */ Ma(function(b) {
    if (c?.(b), f === !1 || !b || !b.defaultPrevented)
      return i?.(b);
  }, "handleEvent");
}
Ma(bc, "composeEventHandlers");
function C1(c) {
  if (!fg)
    throw new Error("Cannot access window outside of the DOM");
  return c?.ownerDocument?.defaultView ?? window;
}
Ma(C1, "getOwnerWindow");
function ps(c) {
  if (!fg)
    throw new Error("Cannot access document outside of the DOM");
  return c?.ownerDocument ?? document;
}
Ma(ps, "getOwnerDocument");
function dg(c, i = !1) {
  const { activeElement: f } = ps(c);
  if (!f?.nodeName)
    return null;
  if (mg(f) && f.contentDocument)
    return dg(f.contentDocument.body, i);
  if (i) {
    const r = f.getAttribute("aria-activedescendant");
    if (r) {
      const b = ps(f).getElementById(r);
      if (b)
        return b;
    }
  }
  return f;
}
Ma(dg, "getActiveElement");
function mg(c) {
  return c.tagName === "IFRAME";
}
Ma(mg, "isFrame");
var Uu = globalThis?.document ? L.useLayoutEffect : () => {
}, A1 = Object.defineProperty, N1 = (c, i) => A1(c, "name", { value: i, configurable: !0 }), xv = Ec[" useEffectEvent ".trim().toString()], Tv = Ec[" useInsertionEffect ".trim().toString()];
function hg(c) {
  if (typeof xv == "function")
    return xv(c);
  const i = L.useRef(() => {
    throw new Error("Cannot call an event handler while rendering.");
  });
  return typeof Tv == "function" ? Tv(() => {
    i.current = c;
  }) : Uu(() => {
    i.current = c;
  }), L.useMemo(() => ((...f) => i.current?.(...f)), []);
}
N1(hg, "useEffectEvent");
var w1 = Object.defineProperty, Mu = (c, i) => w1(c, "name", { value: i, configurable: !0 }), O1 = Ec[" useInsertionEffect ".trim().toString()] || Uu;
function vg({
  prop: c,
  defaultProp: i,
  onChange: f = /* @__PURE__ */ Mu(() => {
  }, "onChange"),
  caller: r
}) {
  const [b, T, C] = gg({
    defaultProp: i,
    onChange: f
  }), R = c !== void 0, j = R ? c : b, O = L.useCallback(
    (U) => {
      if (R) {
        const p = yg(U) ? U(c) : U;
        p !== c && C.current?.(p);
      } else
        T(U);
    },
    [R, c, T, C]
  );
  return [j, O];
}
Mu(vg, "useControllableState");
function gg({
  defaultProp: c,
  onChange: i
}) {
  const [f, r] = L.useState(c), b = L.useRef(f), T = L.useRef(i);
  return O1(() => {
    T.current = i;
  }, [i]), L.useEffect(() => {
    b.current !== f && (T.current?.(f), b.current = f);
  }, [f, b]), [f, r, T];
}
Mu(gg, "useUncontrolledState");
function yg(c) {
  return typeof c == "function";
}
Mu(yg, "isFunction");
var _v = /* @__PURE__ */ Symbol("RADIX:SYNC_STATE");
function R1(c, i, f, r) {
  const { prop: b, defaultProp: T, onChange: C, caller: R } = i, j = b !== void 0, O = hg(C), U = [{ ...f, state: T }];
  r && U.push(r);
  const [p, H] = L.useReducer(
    (Q, se) => {
      if (se.type === _v)
        return { ...Q, state: se.state };
      const ee = c(Q, se);
      return j && !Object.is(ee.state, Q.state) && O(ee.state), ee;
    },
    ...U
  ), I = p.state, $ = L.useRef(I);
  L.useEffect(() => {
    $.current !== I && ($.current = I, j || O(I));
  }, [I, $, j]);
  const re = L.useMemo(() => b !== void 0 ? { ...p, state: b } : p, [p, b]);
  return L.useEffect(() => {
    j && !Object.is(b, p.state) && H({ type: _v, state: b });
  }, [b, p.state, j]), [re, H];
}
Mu(R1, "useControllableStateReducer");
var U1 = Object.defineProperty, M1 = (c, i) => U1(c, "name", { value: i, configurable: !0 });
function bg(c) {
  const [i, f] = L.useState(void 0);
  return Uu(() => {
    if (c) {
      f({ width: c.offsetWidth, height: c.offsetHeight });
      let r = 0;
      const b = new ResizeObserver((T) => {
        if (!Array.isArray(T) || !T.length)
          return;
        const C = T[0];
        window.cancelAnimationFrame(r), r = window.requestAnimationFrame(() => {
          let R, j;
          if ("borderBoxSize" in C) {
            const O = C.borderBoxSize, U = Array.isArray(O) ? O[0] : O;
            R = U.inlineSize, j = U.blockSize;
          } else
            R = c.offsetWidth, j = c.offsetHeight;
          f({ width: R, height: j });
        });
      });
      return b.observe(c, { box: "border-box" }), () => {
        window.cancelAnimationFrame(r), b.unobserve(c);
      };
    } else
      f(void 0);
  }, [c]), i;
}
M1(bg, "useSize");
var D1 = Object.defineProperty, Rl = (c, i) => D1(c, "name", { value: i, configurable: !0 });
function pg(c, i) {
  return L.useReducer((f, r) => i[f][r] ?? f, c);
}
Rl(pg, "useStateMachine");
var j1 = /* @__PURE__ */ Rl((c) => {
  const { present: i, children: f } = c, r = Sg(i), b = typeof f == "function" ? f({ present: r.isPresent }) : L.Children.only(f), T = Eg(r.ref, xg(b));
  return typeof f == "function" || r.isPresent ? L.cloneElement(b, { ref: T }) : null;
}, "Presence");
function Sg(c) {
  const [i, f] = L.useState(), r = L.useRef(null), b = L.useRef(c), T = L.useRef("none"), C = L.useRef(void 0), R = c ? "mounted" : "unmounted", [j, O] = pg(R, {
    mounted: {
      UNMOUNT: "unmounted",
      ANIMATION_OUT: "unmountSuspended"
    },
    unmountSuspended: {
      MOUNT: "mounted",
      ANIMATION_END: "unmounted"
    },
    unmounted: {
      MOUNT: "mounted"
    }
  });
  return L.useEffect(() => {
    j === "mounted" ? (T.current = C.current ?? Ua(r.current), C.current = void 0) : T.current = "none";
  }, [j]), Uu(() => {
    const U = r.current, p = b.current;
    if (p !== c) {
      const I = T.current, $ = Ua(U);
      c ? (C.current = $, O("MOUNT")) : $ === "none" || U?.display === "none" ? O("UNMOUNT") : O(p && I !== $ ? "ANIMATION_OUT" : "UNMOUNT"), b.current = c;
    }
  }, [c, O]), Uu(() => {
    if (i) {
      let U;
      const p = i.ownerDocument.defaultView ?? window, H = /* @__PURE__ */ Rl(($) => {
        const Q = Ua(r.current).includes(CSS.escape($.animationName));
        if ($.target === i && Q && (O("ANIMATION_END"), !b.current)) {
          const se = i.style.animationFillMode;
          i.style.animationFillMode = "forwards", U = p.setTimeout(() => {
            i.style.animationFillMode === "forwards" && (i.style.animationFillMode = se);
          });
        }
      }, "handleAnimationEnd"), I = /* @__PURE__ */ Rl(($) => {
        $.target === i && (T.current = Ua(r.current));
      }, "handleAnimationStart");
      return i.addEventListener("animationstart", I), i.addEventListener("animationcancel", H), i.addEventListener("animationend", H), () => {
        p.clearTimeout(U), i.removeEventListener("animationstart", I), i.removeEventListener("animationcancel", H), i.removeEventListener("animationend", H);
      };
    } else
      O("ANIMATION_END");
  }, [i, O]), {
    isPresent: ["mounted", "unmountSuspended"].includes(j),
    ref: L.useCallback((U) => {
      if (U) {
        const p = getComputedStyle(U);
        r.current = p, C.current = Ua(p);
      } else
        r.current = null;
      f(U);
    }, [])
  };
}
Rl(Sg, "usePresence");
function Ss(c, i) {
  if (typeof c == "function")
    return c(i);
  c != null && (c.current = i);
}
Rl(Ss, "setRef");
function Eg(...c) {
  const i = L.useRef(c);
  return i.current = c, L.useCallback((f) => {
    const r = i.current;
    let b = !1;
    const T = r.map((C) => {
      const R = Ss(C, f);
      return !b && typeof R == "function" && (b = !0), R;
    });
    if (b)
      return () => {
        for (let C = 0; C < T.length; C++) {
          const R = T[C];
          typeof R == "function" ? R() : Ss(r[C], null);
        }
      };
  }, []);
}
Rl(Eg, "useStableComposedRefs");
function Ua(c) {
  return c?.animationName || "none";
}
Rl(Ua, "getAnimationName");
function xg(c) {
  let i = Object.getOwnPropertyDescriptor(c.props, "ref")?.get, f = i && "isReactWarning" in i && i.isReactWarning;
  return f ? c.ref : (i = Object.getOwnPropertyDescriptor(c, "ref")?.get, f = i && "isReactWarning" in i && i.isReactWarning, f ? c.props.ref : c.props.ref || c.ref);
}
Rl(xg, "getElementRef");
var H1 = Object.defineProperty, Ul = (c, i) => H1(c, "name", { value: i, configurable: !0 }), ws = "Checkbox", [k1, gS] = /* @__PURE__ */ rg(ws), [B1, Os] = k1(ws);
function Tg(c) {
  const {
    __scopeCheckbox: i,
    checked: f,
    children: r,
    defaultChecked: b,
    disabled: T,
    form: C,
    name: R,
    onCheckedChange: j,
    required: O,
    value: U = "on",
    // @ts-expect-error
    internal_do_not_use_render: p
  } = c, [H, I] = vg({
    prop: f,
    defaultProp: b ?? !1,
    onChange: j,
    caller: ws
  }), [$, re] = L.useState(null), [Q, se] = L.useState(null), [ee, ge] = L.useState(null), ze = $ ? !!C || !!$.closest("form") : (
    // We set this to true by default so that events bubble to forms without JS (SSR)
    !0
  ), Ee = {
    checked: H,
    disabled: T,
    setChecked: I,
    control: $,
    setControl: re,
    name: R,
    form: C,
    value: U,
    userClick: ee,
    onUserClick: ge,
    required: O,
    defaultChecked: Jt(b) ? !1 : b,
    isFormControl: ze,
    bubbleInput: Q,
    setBubbleInput: se
  };
  return /* @__PURE__ */ w.jsx(
    B1,
    {
      scope: i,
      ...Ee,
      children: _g(p) ? p(Ee) : r
    }
  );
}
Ul(Tg, "CheckboxProvider");
var L1 = "CheckboxTrigger", Y1 = /* @__PURE__ */ L.forwardRef(
  /* @__PURE__ */ Ul(function({ __scopeCheckbox: i, onKeyDown: f, onClick: r, ...b }, T) {
    const {
      control: C,
      value: R,
      disabled: j,
      checked: O,
      required: U,
      setControl: p,
      setChecked: H,
      onUserClick: I,
      isFormControl: $,
      bubbleInput: re
    } = Os(L1, i), Q = xc(T, p), se = L.useRef(O);
    return L.useEffect(() => {
      const ee = C?.form;
      if (ee) {
        const ge = /* @__PURE__ */ Ul(() => H(se.current), "reset");
        return ee.addEventListener("reset", ge), () => ee.removeEventListener("reset", ge);
      }
    }, [C, H]), /* @__PURE__ */ w.jsx(
      Tc.button,
      {
        type: "button",
        role: "checkbox",
        "aria-checked": Jt(O) ? "mixed" : O,
        "aria-required": U,
        "data-state": Rs(O),
        "data-disabled": j ? "" : void 0,
        disabled: j,
        value: R,
        ...b,
        ref: Q,
        onKeyDown: bc(f, (ee) => {
          ee.key === "Enter" && ee.preventDefault();
        }),
        onClick: bc(r, (ee) => {
          const ge = ee.isPropagationStopped();
          I({
            requestedChecked: Jt(O) ? !0 : !O,
            hasConsumerStoppedPropagation: ge
          }), H((ze) => Jt(ze) ? !0 : !ze), re && $ && (ge || ee.stopPropagation());
        })
      }
    );
  }, "CheckboxTrigger")
), q1 = /* @__PURE__ */ L.forwardRef(
  // blank line to reduce diff noise
  /* @__PURE__ */ Ul(function(i, f) {
    const {
      __scopeCheckbox: r,
      name: b,
      checked: T,
      defaultChecked: C,
      required: R,
      disabled: j,
      value: O,
      onCheckedChange: U,
      form: p,
      ...H
    } = i;
    return /* @__PURE__ */ w.jsx(
      Tg,
      {
        __scopeCheckbox: r,
        checked: T,
        defaultChecked: C,
        disabled: j,
        required: R,
        onCheckedChange: U,
        name: b,
        form: p,
        value: O,
        internal_do_not_use_render: ({ isFormControl: I }) => /* @__PURE__ */ w.jsxs(w.Fragment, { children: [
          /* @__PURE__ */ w.jsx(
            Y1,
            {
              ...H,
              ref: f,
              __scopeCheckbox: r
            }
          ),
          I && /* @__PURE__ */ w.jsx(
            Q1,
            {
              __scopeCheckbox: r
            }
          )
        ] })
      }
    );
  }, "Checkbox")
), G1 = "CheckboxIndicator", V1 = /* @__PURE__ */ L.forwardRef(
  // blank line to reduce diff noise
  /* @__PURE__ */ Ul(function(i, f) {
    const { __scopeCheckbox: r, forceMount: b, ...T } = i, C = Os(G1, r);
    return /* @__PURE__ */ w.jsx(
      j1,
      {
        present: b || Jt(C.checked) || C.checked === !0,
        children: /* @__PURE__ */ w.jsx(
          Tc.span,
          {
            "data-state": Rs(C.checked),
            "data-disabled": C.disabled ? "" : void 0,
            ...T,
            ref: f,
            style: { pointerEvents: "none", ...i.style }
          }
        )
      }
    );
  }, "CheckboxIndicator")
), X1 = "CheckboxBubbleInput", Q1 = /* @__PURE__ */ L.forwardRef(
  // blank line to reduce diff noise
  /* @__PURE__ */ Ul(function({ __scopeCheckbox: i, onClick: f, ...r }, b) {
    const {
      control: T,
      userClick: C,
      checked: R,
      defaultChecked: j,
      required: O,
      disabled: U,
      name: p,
      value: H,
      form: I,
      bubbleInput: $,
      setBubbleInput: re
    } = Os(X1, i), Q = xc(b, re), se = bg(T), ee = L.useRef(!1), ge = L.useRef(R), ze = L.useRef(C), Ee = L.useRef(null);
    L.useEffect(() => {
      const le = $;
      if (!le) return;
      const k = window.HTMLInputElement.prototype, qe = Object.getOwnPropertyDescriptor(
        k,
        "checked"
      ).set;
      if (!qe) return;
      const Ge = ge.current !== R;
      ge.current = R;
      const Be = C !== null && C !== ze.current;
      if (ze.current = C, Be)
        Ee.current = Ge ? null : C, Ge && (le.indeterminate = Jt(R), qe.call(le, Jt(R) ? !1 : R)), le.dispatchEvent(
          new Event("click", { bubbles: !C.hasConsumerStoppedPropagation })
        );
      else if (Ge) {
        const mt = Ee.current;
        Ee.current = null;
        const at = mt?.requestedChecked === R;
        ee.current = !0, le.indeterminate = Jt(R), qe.call(le, Jt(R) ? !1 : R), le.dispatchEvent(
          new Event("click", {
            bubbles: !(at && mt.hasConsumerStoppedPropagation)
          })
        ), ee.current = !1;
      }
    }, [$, R, C]);
    const De = L.useRef(Jt(R) ? !1 : R);
    return /* @__PURE__ */ w.jsx(
      Tc.input,
      {
        type: "checkbox",
        "aria-hidden": !0,
        defaultChecked: j ?? De.current,
        required: O,
        disabled: U,
        name: p,
        value: H,
        form: I,
        ...r,
        tabIndex: -1,
        ref: Q,
        onClick: bc(f, (le) => {
          ee.current && le.stopPropagation();
        }),
        style: {
          ...r.style,
          ...se,
          position: "absolute",
          pointerEvents: "none",
          opacity: 0,
          margin: 0,
          // We transform because the input is absolutely positioned but we have
          // rendered it **after** the button. This pulls it back to sit on top
          // of the button.
          transform: "translateX(-100%)"
        }
      }
    );
  }, "CheckboxBubbleInput")
);
function _g(c) {
  return typeof c == "function";
}
Ul(_g, "isFunction");
function Jt(c) {
  return c === "indeterminate";
}
Ul(Jt, "isIndeterminate");
function Rs(c) {
  return Jt(c) ? "indeterminate" : c ? "checked" : "unchecked";
}
Ul(Rs, "getState");
const Z1 = L.forwardRef(({ className: c, ...i }, f) => /* @__PURE__ */ w.jsx(
  q1,
  {
    ref: f,
    className: Fe(
      "peer mt-0.5 h-5 w-5 shrink-0 rounded-md border border-input bg-background focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-60 data-[state=checked]:border-primary data-[state=checked]:bg-primary data-[state=checked]:text-primary-foreground aria-[invalid=true]:border-destructive",
      c
    ),
    ...i,
    children: /* @__PURE__ */ w.jsx(V1, { className: "flex items-center justify-center text-current", children: /* @__PURE__ */ w.jsx($b, { className: "h-3.5 w-3.5", strokeWidth: 3 }) })
  }
));
Z1.displayName = "Checkbox";
const K1 = Ns("inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-medium whitespace-nowrap", {
  variants: {
    variant: {
      default: "border-transparent bg-accent text-accent-foreground",
      success: "border-success-border bg-success-soft text-success",
      warning: "border-warning-border bg-warning-soft text-warning",
      destructive: "border-destructive-border bg-destructive-soft text-destructive",
      info: "border-info-border bg-info-soft text-info",
      outline: "border-border text-muted-foreground"
    }
  },
  defaultVariants: { variant: "default" }
});
function zg({ className: c, variant: i, ...f }) {
  return /* @__PURE__ */ w.jsx("span", { className: Fe(K1({ variant: i }), c), ...f });
}
const J1 = L.forwardRef(({ className: c, ...i }, f) => /* @__PURE__ */ w.jsx("div", { className: "w-full overflow-x-auto", children: /* @__PURE__ */ w.jsx("table", { ref: f, className: Fe("w-full caption-bottom text-sm", c), ...i }) }));
J1.displayName = "Table";
function Cg({ name: c, className: i }) {
  const f = c.split(/\s+/).filter(Boolean).slice(0, 2).map((r) => r[0].toUpperCase()).join("");
  return /* @__PURE__ */ w.jsx("span", { className: Fe("grid size-8 shrink-0 place-items-center rounded-full bg-accent text-xs font-semibold text-accent-foreground", i), children: f });
}
function I1({ tone: c = "dark", className: i }) {
  return /* @__PURE__ */ w.jsxs("div", { className: Fe("flex items-center gap-3", i), children: [
    /* @__PURE__ */ w.jsxs("svg", { width: "40", height: "40", viewBox: "0 0 40 40", fill: "none", "aria-hidden": "true", children: [
      /* @__PURE__ */ w.jsx("defs", { children: /* @__PURE__ */ w.jsxs("radialGradient", { id: "df-orb", cx: "0.3", cy: "0.25", r: "0.9", children: [
        /* @__PURE__ */ w.jsx("stop", { offset: "0", stopColor: "#c4aef5" }),
        /* @__PURE__ */ w.jsx("stop", { offset: "0.55", stopColor: "#8765d7" }),
        /* @__PURE__ */ w.jsx("stop", { offset: "1", stopColor: "#5b3bc2" })
      ] }) }),
      /* @__PURE__ */ w.jsx("circle", { cx: "20", cy: "20", r: "20", fill: "url(#df-orb)" })
    ] }),
    /* @__PURE__ */ w.jsx("span", { className: Fe("text-[28px] font-light leading-none tracking-tight", c === "light" ? "text-white" : "text-foreground"), children: "DocFlow" })
  ] });
}
function Ag(c) {
  if (!(this instanceof Ag))
    throw new Error("The 'Keycloak' constructor must be invoked with 'new'.");
  if (typeof c != "string" && !zv(c))
    throw new Error("The 'Keycloak' constructor must be provided with a configuration object, or a URL to a JSON configuration file.");
  if (zv(c)) {
    const m = "oidcProvider" in c ? ["clientId"] : ["url", "realm", "clientId"];
    for (const g of m)
      if (!c[g])
        throw new Error(`The configuration object is missing the required '${g}' property.`);
  }
  var i = this, f, r = [], b, T = {
    enable: !0,
    callbackList: [],
    interval: 5
  };
  i.didInitialize = !1;
  var C = !0, R = ce(console.info), j = ce(console.warn);
  globalThis.isSecureContext || j(
    `[KEYCLOAK] Keycloak JS must be used in a 'secure context' to function properly as it relies on browser APIs that are otherwise not available.
Continuing to run your application insecurely will lead to unexpected behavior and breakage.

For more information see: https://developer.mozilla.org/en-US/docs/Web/Security/Secure_Contexts`
  ), i.init = function(m) {
    if (i.didInitialize)
      throw new Error("A 'Keycloak' instance can only be initialized once.");
    i.didInitialize = !0, i.authenticated = !1, b = ae();
    var g = ["default", "cordova", "cordova-native"];
    if (m && g.indexOf(m.adapter) > -1 ? f = at(m.adapter) : m && typeof m.adapter == "object" ? f = m.adapter : window.Cordova || window.cordova ? f = at("cordova") : f = at(), m) {
      if (typeof m.useNonce < "u" && (C = m.useNonce), typeof m.checkLoginIframe < "u" && (T.enable = m.checkLoginIframe), m.checkLoginIframeInterval && (T.interval = m.checkLoginIframeInterval), m.onLoad === "login-required" && (i.loginRequired = !0), m.responseMode)
        if (m.responseMode === "query" || m.responseMode === "fragment")
          i.responseMode = m.responseMode;
        else
          throw "Invalid value for responseMode";
      if (m.flow) {
        switch (m.flow) {
          case "standard":
            i.responseType = "code";
            break;
          case "implicit":
            i.responseType = "id_token token";
            break;
          case "hybrid":
            i.responseType = "code id_token token";
            break;
          default:
            throw "Invalid value for flow";
        }
        i.flow = m.flow;
      }
      if (m.timeSkew != null && (i.timeSkew = m.timeSkew), m.redirectUri && (i.redirectUri = m.redirectUri), m.silentCheckSsoRedirectUri && (i.silentCheckSsoRedirectUri = m.silentCheckSsoRedirectUri), typeof m.silentCheckSsoFallback == "boolean" ? i.silentCheckSsoFallback = m.silentCheckSsoFallback : i.silentCheckSsoFallback = !0, typeof m.pkceMethod < "u") {
        if (m.pkceMethod !== "S256" && m.pkceMethod !== !1)
          throw new TypeError(`Invalid value for pkceMethod', expected 'S256' or false but got ${m.pkceMethod}.`);
        i.pkceMethod = m.pkceMethod;
      } else
        i.pkceMethod = "S256";
      typeof m.enableLogging == "boolean" ? i.enableLogging = m.enableLogging : i.enableLogging = !1, m.logoutMethod === "POST" ? i.logoutMethod = "POST" : i.logoutMethod = "GET", typeof m.scope == "string" && (i.scope = m.scope), typeof m.acrValues == "string" && (i.acrValues = m.acrValues), typeof m.messageReceiveTimeout == "number" && m.messageReceiveTimeout > 0 ? i.messageReceiveTimeout = m.messageReceiveTimeout : i.messageReceiveTimeout = 1e4;
    }
    i.responseMode || (i.responseMode = "fragment"), i.responseType || (i.responseType = "code", i.flow = "standard");
    var q = k(), G = k();
    G.promise.then(function() {
      i.onReady && i.onReady(i.authenticated), q.setSuccess(i.authenticated);
    }).catch(function(_) {
      q.setError(_);
    });
    var Y = se();
    function d() {
      var _ = function(V) {
        V || (K.prompt = "none"), m && m.locale && (K.locale = m.locale), i.login(K).then(function() {
          G.setSuccess();
        }).catch(function(ie) {
          G.setError(ie);
        });
      }, B = async function() {
        var V = document.createElement("iframe"), ie = await i.createLoginUrl({ prompt: "none", redirectUri: i.silentCheckSsoRedirectUri });
        V.setAttribute("src", ie), V.setAttribute("sandbox", "allow-storage-access-by-user-activation allow-scripts allow-same-origin"), V.setAttribute("title", "keycloak-silent-check-sso"), V.style.display = "none", document.body.appendChild(V);
        var J = function(ne) {
          if (!(ne.origin !== window.location.origin || V.contentWindow !== ne.source)) {
            var Le = Ee(ne.data);
            Q(Le, G), document.body.removeChild(V), window.removeEventListener("message", J);
          }
        };
        window.addEventListener("message", J);
      }, K = {};
      switch (m.onLoad) {
        case "check-sso":
          T.enable ? qe().then(function() {
            Be().then(function(V) {
              V ? G.setSuccess() : i.silentCheckSsoRedirectUri ? B() : _(!1);
            }).catch(function(V) {
              G.setError(V);
            });
          }) : i.silentCheckSsoRedirectUri ? B() : _(!1);
          break;
        case "login-required":
          _(!0);
          break;
        default:
          throw "Invalid value for onLoad";
      }
    }
    function v() {
      var _ = Ee(window.location.href);
      if (_ && window.history.replaceState(window.history.state, null, _.newUrl), _ && _.valid)
        return qe().then(function() {
          Q(_, G);
        }).catch(function(B) {
          G.setError(B);
        });
      m ? m.token && m.refreshToken ? (ge(m.token, m.refreshToken, m.idToken), T.enable ? qe().then(function() {
        Be().then(function(B) {
          B ? (i.onAuthSuccess && i.onAuthSuccess(), G.setSuccess(), Ge()) : G.setSuccess();
        }).catch(function(B) {
          G.setError(B);
        });
      }) : i.updateToken(-1).then(function() {
        i.onAuthSuccess && i.onAuthSuccess(), G.setSuccess();
      }).catch(function(B) {
        i.onAuthError && i.onAuthError(), m.onLoad ? d() : G.setError(B);
      })) : m.onLoad ? d() : G.setSuccess() : G.setSuccess();
    }
    return Y.then(function() {
      mt().then(v).catch(function(_) {
        q.setError(_);
      });
    }), Y.catch(function(_) {
      q.setError(_);
    }), q.promise;
  }, i.login = function(m) {
    return f.login(m);
  };
  function O(m) {
    if (typeof crypto > "u" || typeof crypto.getRandomValues > "u")
      throw new Error("Web Crypto API is not available.");
    return crypto.getRandomValues(new Uint8Array(m));
  }
  function U(m) {
    return p(m, "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789");
  }
  function p(m, g) {
    for (var q = O(m), G = new Array(m), Y = 0; Y < m; Y++)
      G[Y] = g.charCodeAt(q[Y] % g.length);
    return String.fromCharCode.apply(null, G);
  }
  async function H(m, g) {
    if (m !== "S256")
      throw new TypeError(`Invalid value for 'pkceMethod', expected 'S256' but got '${m}'.`);
    const q = new Uint8Array(await F1(g));
    return $1(q).replace(/\+/g, "-").replace(/\//g, "_").replace(/\=/g, "");
  }
  function I(m) {
    var g = {
      id_token: {
        acr: m
      }
    };
    return JSON.stringify(g);
  }
  i.createLoginUrl = async function(m) {
    var g = ze(), q = ze(), G = f.redirectUri(m), Y = {
      state: g,
      nonce: q,
      redirectUri: encodeURIComponent(G),
      loginOptions: m
    };
    m && m.prompt && (Y.prompt = m.prompt);
    var d;
    m && m.action == "register" ? d = i.endpoints.register() : d = i.endpoints.authorize();
    var v = m && m.scope || i.scope;
    v ? v.indexOf("openid") === -1 && (v = "openid " + v) : v = "openid";
    var _ = d + "?client_id=" + encodeURIComponent(i.clientId) + "&redirect_uri=" + encodeURIComponent(G) + "&state=" + encodeURIComponent(g) + "&response_mode=" + encodeURIComponent(i.responseMode) + "&response_type=" + encodeURIComponent(i.responseType) + "&scope=" + encodeURIComponent(v);
    if (C && (_ = _ + "&nonce=" + encodeURIComponent(q)), m && m.prompt && (_ += "&prompt=" + encodeURIComponent(m.prompt)), m && typeof m.maxAge == "number" && (_ += "&max_age=" + encodeURIComponent(m.maxAge)), m && m.loginHint && (_ += "&login_hint=" + encodeURIComponent(m.loginHint)), m && m.idpHint && (_ += "&kc_idp_hint=" + encodeURIComponent(m.idpHint)), m && m.action && m.action != "register" && (_ += "&kc_action=" + encodeURIComponent(m.action)), m && m.locale && (_ += "&ui_locales=" + encodeURIComponent(m.locale)), m && m.acr) {
      var B = I(m.acr);
      _ += "&claims=" + encodeURIComponent(B);
    }
    if ((m && m.acrValues || i.acrValues) && (_ += "&acr_values=" + encodeURIComponent(m.acrValues || i.acrValues)), i.pkceMethod)
      try {
        const K = U(96), V = await H(i.pkceMethod, K);
        Y.pkceCodeVerifier = K, _ += "&code_challenge=" + V, _ += "&code_challenge_method=" + i.pkceMethod;
      } catch (K) {
        throw new Error("Failed to generate PKCE challenge.", { cause: K });
      }
    return b.add(Y), _;
  }, i.logout = function(m) {
    return f.logout(m);
  }, i.createLogoutUrl = function(m) {
    if ((m?.logoutMethod ?? i.logoutMethod) === "POST")
      return i.endpoints.logout();
    var q = i.endpoints.logout() + "?client_id=" + encodeURIComponent(i.clientId) + "&post_logout_redirect_uri=" + encodeURIComponent(f.redirectUri(m, !1));
    return i.idToken && (q += "&id_token_hint=" + encodeURIComponent(i.idToken)), q;
  }, i.register = function(m) {
    return f.register(m);
  }, i.createRegisterUrl = async function(m) {
    return m || (m = {}), m.action = "register", await i.createLoginUrl(m);
  }, i.createAccountUrl = function(m) {
    var g = $(), q = void 0;
    return typeof g < "u" && (q = g + "/account?referrer=" + encodeURIComponent(i.clientId) + "&referrer_uri=" + encodeURIComponent(f.redirectUri(m))), q;
  }, i.accountManagement = function() {
    return f.accountManagement();
  }, i.hasRealmRole = function(m) {
    var g = i.realmAccess;
    return !!g && g.roles.indexOf(m) >= 0;
  }, i.hasResourceRole = function(m, g) {
    if (!i.resourceAccess)
      return !1;
    var q = i.resourceAccess[g || i.clientId];
    return !!q && q.roles.indexOf(m) >= 0;
  }, i.loadUserProfile = function() {
    var m = $() + "/account", g = new XMLHttpRequest();
    g.open("GET", m, !0), g.setRequestHeader("Accept", "application/json"), g.setRequestHeader("Authorization", "bearer " + i.token);
    var q = k();
    return g.onreadystatechange = function() {
      g.readyState == 4 && (g.status == 200 ? (i.profile = JSON.parse(g.responseText), q.setSuccess(i.profile)) : q.setError());
    }, g.send(), q.promise;
  }, i.loadUserInfo = function() {
    var m = i.endpoints.userinfo(), g = new XMLHttpRequest();
    g.open("GET", m, !0), g.setRequestHeader("Accept", "application/json"), g.setRequestHeader("Authorization", "bearer " + i.token);
    var q = k();
    return g.onreadystatechange = function() {
      g.readyState == 4 && (g.status == 200 ? (i.userInfo = JSON.parse(g.responseText), q.setSuccess(i.userInfo)) : q.setError());
    }, g.send(), q.promise;
  }, i.isTokenExpired = function(m) {
    if (!i.tokenParsed || !i.refreshToken && i.flow != "implicit")
      throw "Not authenticated";
    if (i.timeSkew == null)
      return R("[KEYCLOAK] Unable to determine if token is expired as timeskew is not set"), !0;
    var g = i.tokenParsed.exp - Math.ceil((/* @__PURE__ */ new Date()).getTime() / 1e3) + i.timeSkew;
    if (m) {
      if (isNaN(m))
        throw "Invalid minValidity";
      g -= m;
    }
    return g < 0;
  }, i.updateToken = function(m) {
    var g = k();
    if (!i.refreshToken)
      return g.setError(), g.promise;
    m = m || 5;
    var q = function() {
      var Y = !1;
      if (m == -1 ? (Y = !0, R("[KEYCLOAK] Refreshing token: forced refresh")) : (!i.tokenParsed || i.isTokenExpired(m)) && (Y = !0, R("[KEYCLOAK] Refreshing token: token expired")), !Y)
        g.setSuccess(!1);
      else {
        var d = "grant_type=refresh_token&refresh_token=" + i.refreshToken, v = i.endpoints.token();
        if (r.push(g), r.length == 1) {
          var _ = new XMLHttpRequest();
          _.open("POST", v, !0), _.setRequestHeader("Content-type", "application/x-www-form-urlencoded"), _.withCredentials = !0, d += "&client_id=" + encodeURIComponent(i.clientId);
          var B = (/* @__PURE__ */ new Date()).getTime();
          _.onreadystatechange = function() {
            if (_.readyState == 4)
              if (_.status == 200) {
                R("[KEYCLOAK] Token refreshed"), B = (B + (/* @__PURE__ */ new Date()).getTime()) / 2;
                var K = JSON.parse(_.responseText);
                ge(K.access_token, K.refresh_token, K.id_token, B), i.onAuthRefreshSuccess && i.onAuthRefreshSuccess();
                for (var V = r.pop(); V != null; V = r.pop())
                  V.setSuccess(!0);
              } else {
                j("[KEYCLOAK] Failed to refresh token"), _.status == 400 && i.clearToken(), i.onAuthRefreshError && i.onAuthRefreshError();
                for (var V = r.pop(); V != null; V = r.pop())
                  V.setError(!0);
              }
          }, _.send(d);
        }
      }
    };
    if (T.enable) {
      var G = Be();
      G.then(function() {
        q();
      }).catch(function(Y) {
        g.setError(Y);
      });
    } else
      q();
    return g.promise;
  }, i.clearToken = function() {
    i.token && (ge(null, null, null), i.onAuthLogout && i.onAuthLogout(), i.loginRequired && i.login());
  };
  function $() {
    if (typeof i.authServerUrl < "u")
      return i.authServerUrl.charAt(i.authServerUrl.length - 1) == "/" ? i.authServerUrl + "realms/" + encodeURIComponent(i.realm) : i.authServerUrl + "/realms/" + encodeURIComponent(i.realm);
  }
  function re() {
    return window.location.origin ? window.location.origin : window.location.protocol + "//" + window.location.hostname + (window.location.port ? ":" + window.location.port : "");
  }
  function Q(m, g) {
    var q = m.code, G = m.error, Y = m.prompt, d = (/* @__PURE__ */ new Date()).getTime();
    if (m.kc_action_status && i.onActionUpdate && i.onActionUpdate(m.kc_action_status, m.kc_action), G) {
      if (Y != "none")
        if (m.error_description && m.error_description === "authentication_expired")
          i.login(m.loginOptions);
        else {
          var v = { error: G, error_description: m.error_description };
          i.onAuthError && i.onAuthError(v), g && g.setError(v);
        }
      else
        g && g.setSuccess();
      return;
    } else i.flow != "standard" && (m.access_token || m.id_token) && V(m.access_token, null, m.id_token, !0);
    if (i.flow != "implicit" && q) {
      var _ = "code=" + q + "&grant_type=authorization_code", B = i.endpoints.token(), K = new XMLHttpRequest();
      K.open("POST", B, !0), K.setRequestHeader("Content-type", "application/x-www-form-urlencoded"), _ += "&client_id=" + encodeURIComponent(i.clientId), _ += "&redirect_uri=" + m.redirectUri, m.pkceCodeVerifier && (_ += "&code_verifier=" + m.pkceCodeVerifier), K.withCredentials = !0, K.onreadystatechange = function() {
        if (K.readyState == 4)
          if (K.status == 200) {
            var ie = JSON.parse(K.responseText);
            V(ie.access_token, ie.refresh_token, ie.id_token, i.flow === "standard"), Ge();
          } else
            i.onAuthError && i.onAuthError(), g && g.setError();
      }, K.send(_);
    }
    function V(ie, J, ne, Le) {
      d = (d + (/* @__PURE__ */ new Date()).getTime()) / 2, ge(ie, J, ne, d), C && i.idTokenParsed && i.idTokenParsed.nonce != m.storedNonce ? (R("[KEYCLOAK] Invalid nonce, clearing token"), i.clearToken(), g && g.setError()) : Le && (i.onAuthSuccess && i.onAuthSuccess(), g && g.setSuccess());
    }
  }
  function se() {
    var m = k(), g;
    typeof c == "string" && (g = c);
    function q(v) {
      v ? i.endpoints = {
        authorize: function() {
          return v.authorization_endpoint;
        },
        token: function() {
          return v.token_endpoint;
        },
        logout: function() {
          if (!v.end_session_endpoint)
            throw "Not supported by the OIDC server";
          return v.end_session_endpoint;
        },
        checkSessionIframe: function() {
          if (!v.check_session_iframe)
            throw "Not supported by the OIDC server";
          return v.check_session_iframe;
        },
        register: function() {
          throw 'Redirection to "Register user" page not supported in standard OIDC mode';
        },
        userinfo: function() {
          if (!v.userinfo_endpoint)
            throw "Not supported by the OIDC server";
          return v.userinfo_endpoint;
        }
      } : i.endpoints = {
        authorize: function() {
          return $() + "/protocol/openid-connect/auth";
        },
        token: function() {
          return $() + "/protocol/openid-connect/token";
        },
        logout: function() {
          return $() + "/protocol/openid-connect/logout";
        },
        checkSessionIframe: function() {
          return $() + "/protocol/openid-connect/login-status-iframe.html";
        },
        thirdPartyCookiesIframe: function() {
          return $() + "/protocol/openid-connect/3p-cookies/step1.html";
        },
        register: function() {
          return $() + "/protocol/openid-connect/registrations";
        },
        userinfo: function() {
          return $() + "/protocol/openid-connect/userinfo";
        }
      };
    }
    if (g) {
      var G = new XMLHttpRequest();
      G.open("GET", g, !0), G.setRequestHeader("Accept", "application/json"), G.onreadystatechange = function() {
        if (G.readyState == 4)
          if (G.status == 200 || ee(G)) {
            var v = JSON.parse(G.responseText);
            i.authServerUrl = v["auth-server-url"], i.realm = v.realm, i.clientId = v.resource, q(null), m.setSuccess();
          } else
            m.setError();
      }, G.send();
    } else {
      i.clientId = c.clientId;
      var Y = c.oidcProvider;
      if (!Y)
        i.authServerUrl = c.url, i.realm = c.realm, q(null), m.setSuccess();
      else if (typeof Y == "string") {
        var d;
        Y.charAt(Y.length - 1) == "/" ? d = Y + ".well-known/openid-configuration" : d = Y + "/.well-known/openid-configuration";
        var G = new XMLHttpRequest();
        G.open("GET", d, !0), G.setRequestHeader("Accept", "application/json"), G.onreadystatechange = function() {
          if (G.readyState == 4)
            if (G.status == 200 || ee(G)) {
              var _ = JSON.parse(G.responseText);
              q(_), m.setSuccess();
            } else
              m.setError();
        }, G.send();
      } else
        q(Y), m.setSuccess();
    }
    return m.promise;
  }
  function ee(m) {
    return m.status == 0 && m.responseText && m.responseURL.startsWith("file:");
  }
  function ge(m, g, q, G) {
    if (i.tokenTimeoutHandle && (clearTimeout(i.tokenTimeoutHandle), i.tokenTimeoutHandle = null), g ? (i.refreshToken = g, i.refreshTokenParsed = ms(g)) : (delete i.refreshToken, delete i.refreshTokenParsed), q ? (i.idToken = q, i.idTokenParsed = ms(q)) : (delete i.idToken, delete i.idTokenParsed), m) {
      if (i.token = m, i.tokenParsed = ms(m), i.sessionId = i.tokenParsed.sid, i.authenticated = !0, i.subject = i.tokenParsed.sub, i.realmAccess = i.tokenParsed.realm_access, i.resourceAccess = i.tokenParsed.resource_access, G && (i.timeSkew = Math.floor(G / 1e3) - i.tokenParsed.iat), i.timeSkew != null && (R("[KEYCLOAK] Estimated time difference between browser and server is " + i.timeSkew + " seconds"), i.onTokenExpired)) {
        var Y = (i.tokenParsed.exp - (/* @__PURE__ */ new Date()).getTime() / 1e3 + i.timeSkew) * 1e3;
        R("[KEYCLOAK] Token expires in " + Math.round(Y / 1e3) + " s"), Y <= 0 ? i.onTokenExpired() : i.tokenTimeoutHandle = setTimeout(i.onTokenExpired, Y);
      }
    } else
      delete i.token, delete i.tokenParsed, delete i.subject, delete i.realmAccess, delete i.resourceAccess, i.authenticated = !1;
  }
  function ze() {
    if (typeof crypto > "u" || typeof crypto.randomUUID > "u")
      throw new Error("Web Crypto API is not available.");
    return crypto.randomUUID();
  }
  function Ee(m) {
    var g = De(m);
    if (g) {
      var q = b.get(g.state);
      return q && (g.valid = !0, g.redirectUri = q.redirectUri, g.storedNonce = q.nonce, g.prompt = q.prompt, g.pkceCodeVerifier = q.pkceCodeVerifier, g.loginOptions = q.loginOptions), g;
    }
  }
  function De(m) {
    var g;
    switch (i.flow) {
      case "standard":
        g = ["code", "state", "session_state", "kc_action_status", "kc_action", "iss"];
        break;
      case "implicit":
        g = ["access_token", "token_type", "id_token", "state", "session_state", "expires_in", "kc_action_status", "kc_action", "iss"];
        break;
      case "hybrid":
        g = ["access_token", "token_type", "id_token", "code", "state", "session_state", "expires_in", "kc_action_status", "kc_action", "iss"];
        break;
    }
    g.push("error"), g.push("error_description"), g.push("error_uri");
    var q = m.indexOf("?"), G = m.indexOf("#"), Y, d;
    if (i.responseMode === "query" && q !== -1 ? (Y = m.substring(0, q), d = le(m.substring(q + 1, G !== -1 ? G : m.length), g), d.paramsString !== "" && (Y += "?" + d.paramsString), G !== -1 && (Y += m.substring(G))) : i.responseMode === "fragment" && G !== -1 && (Y = m.substring(0, G), d = le(m.substring(G + 1), g), d.paramsString !== "" && (Y += "#" + d.paramsString)), d && d.oauthParams) {
      if (i.flow === "standard" || i.flow === "hybrid") {
        if ((d.oauthParams.code || d.oauthParams.error) && d.oauthParams.state)
          return d.oauthParams.newUrl = Y, d.oauthParams;
      } else if (i.flow === "implicit" && (d.oauthParams.access_token || d.oauthParams.error) && d.oauthParams.state)
        return d.oauthParams.newUrl = Y, d.oauthParams;
    }
  }
  function le(m, g) {
    for (var q = m.split("&"), G = {
      paramsString: "",
      oauthParams: {}
    }, Y = 0; Y < q.length; Y++) {
      var d = q[Y].indexOf("="), v = q[Y].slice(0, d);
      g.indexOf(v) !== -1 ? G.oauthParams[v] = q[Y].slice(d + 1) : (G.paramsString !== "" && (G.paramsString += "&"), G.paramsString += q[Y]);
    }
    return G;
  }
  function k() {
    var m = {
      setSuccess: function(g) {
        m.resolve(g);
      },
      setError: function(g) {
        m.reject(g);
      }
    };
    return m.promise = new Promise(function(g, q) {
      m.resolve = g, m.reject = q;
    }), m;
  }
  function Ue(m, g, q) {
    var G = null, Y = new Promise(function(d, v) {
      G = setTimeout(function() {
        v({ error: q });
      }, g);
    });
    return Promise.race([m, Y]).finally(function() {
      clearTimeout(G);
    });
  }
  function qe() {
    var m = k();
    if (!T.enable || T.iframe)
      return m.setSuccess(), m.promise;
    var g = document.createElement("iframe");
    T.iframe = g, g.onload = function() {
      var Y = i.endpoints.authorize();
      Y.charAt(0) === "/" ? T.iframeOrigin = re() : T.iframeOrigin = Y.substring(0, Y.indexOf("/", 8)), m.setSuccess();
    };
    var q = i.endpoints.checkSessionIframe();
    g.setAttribute("src", q), g.setAttribute("sandbox", "allow-storage-access-by-user-activation allow-scripts allow-same-origin"), g.setAttribute("title", "keycloak-session-iframe"), g.style.display = "none", document.body.appendChild(g);
    var G = function(Y) {
      if (!(Y.origin !== T.iframeOrigin || T.iframe.contentWindow !== Y.source) && (Y.data == "unchanged" || Y.data == "changed" || Y.data == "error")) {
        Y.data != "unchanged" && i.clearToken();
        for (var d = T.callbackList.splice(0, T.callbackList.length), v = d.length - 1; v >= 0; --v) {
          var _ = d[v];
          Y.data == "error" ? _.setError() : _.setSuccess(Y.data == "unchanged");
        }
      }
    };
    return window.addEventListener("message", G, !1), m.promise;
  }
  function Ge() {
    T.enable && i.token && setTimeout(function() {
      Be().then(function(m) {
        m && Ge();
      });
    }, T.interval * 1e3);
  }
  function Be() {
    var m = k();
    if (T.iframe && T.iframeOrigin) {
      var g = i.clientId + " " + (i.sessionId ? i.sessionId : "");
      T.callbackList.push(m);
      var q = T.iframeOrigin;
      T.callbackList.length == 1 && T.iframe.contentWindow.postMessage(g, q);
    } else
      m.setSuccess();
    return m.promise;
  }
  function mt() {
    var m = k();
    if (T.enable || i.silentCheckSsoRedirectUri) {
      var g = document.createElement("iframe");
      g.setAttribute("src", i.endpoints.thirdPartyCookiesIframe()), g.setAttribute("sandbox", "allow-storage-access-by-user-activation allow-scripts allow-same-origin"), g.setAttribute("title", "keycloak-3p-check-iframe"), g.style.display = "none", document.body.appendChild(g);
      var q = function(G) {
        g.contentWindow === G.source && (G.data !== "supported" && G.data !== "unsupported" || (G.data === "unsupported" && (j(
          `[KEYCLOAK] Your browser is blocking access to 3rd-party cookies, this means:

 - It is not possible to retrieve tokens without redirecting to the Keycloak server (a.k.a. no support for silent authentication).
 - It is not possible to automatically detect changes to the session status (such as the user logging out in another tab).

For more information see: https://www.keycloak.org/docs/latest/securing_apps/#_modern_browsers`
        ), T.enable = !1, i.silentCheckSsoFallback && (i.silentCheckSsoRedirectUri = !1)), document.body.removeChild(g), window.removeEventListener("message", q), m.setSuccess()));
      };
      window.addEventListener("message", q, !1);
    } else
      m.setSuccess();
    return Ue(m.promise, i.messageReceiveTimeout, "Timeout when waiting for 3rd party check iframe message.");
  }
  function at(m) {
    if (!m || m == "default")
      return {
        login: async function(v) {
          return window.location.assign(await i.createLoginUrl(v)), k().promise;
        },
        logout: async function(v) {
          if ((v?.logoutMethod ?? i.logoutMethod) === "GET") {
            window.location.replace(i.createLogoutUrl(v));
            return;
          }
          const B = i.createLogoutUrl(v), K = await fetch(B, {
            method: "POST",
            headers: {
              "Content-Type": "application/x-www-form-urlencoded"
            },
            body: new URLSearchParams({
              id_token_hint: i.idToken,
              client_id: i.clientId,
              post_logout_redirect_uri: f.redirectUri(v, !1)
            })
          });
          if (K.redirected) {
            window.location.href = K.url;
            return;
          }
          if (K.ok) {
            window.location.reload();
            return;
          }
          throw new Error("Logout failed, request returned an error code.");
        },
        register: function(v) {
          return window.location.assign(i.createRegisterUrl(v)), k().promise;
        },
        accountManagement: function() {
          var v = i.createAccountUrl();
          if (typeof v < "u")
            window.location.href = v;
          else
            throw "Not supported by the OIDC server";
          return k().promise;
        },
        redirectUri: function(v, _) {
          return v && v.redirectUri ? v.redirectUri : i.redirectUri ? i.redirectUri : location.href;
        }
      };
    if (m == "cordova") {
      T.enable = !1;
      var g = function(v, _, B) {
        return window.cordova && window.cordova.InAppBrowser ? window.cordova.InAppBrowser.open(v, _, B) : window.open(v, _, B);
      }, q = function(v) {
        return v && v.cordovaOptions ? Object.keys(v.cordovaOptions).reduce(function(_, B) {
          return _[B] = v.cordovaOptions[B], _;
        }, {}) : {};
      }, G = function(v) {
        return Object.keys(v).reduce(function(_, B) {
          return _.push(B + "=" + v[B]), _;
        }, []).join(",");
      }, Y = function(v) {
        var _ = q(v);
        return _.location = "no", v && v.prompt == "none" && (_.hidden = "yes"), G(_);
      }, d = function() {
        return i.redirectUri || "http://localhost";
      };
      return {
        login: async function(v) {
          var _ = k(), B = Y(v), K = await i.createLoginUrl(v), V = g(K, "_blank", B), ie = !1, J = !1, ne = function() {
            J = !0, V.close();
          };
          return V.addEventListener("loadstart", function(Le) {
            if (Le.url.indexOf(d()) == 0) {
              var kt = Ee(Le.url);
              Q(kt, _), ne(), ie = !0;
            }
          }), V.addEventListener("loaderror", function(Le) {
            if (!ie)
              if (Le.url.indexOf(d()) == 0) {
                var kt = Ee(Le.url);
                Q(kt, _), ne(), ie = !0;
              } else
                _.setError(), ne();
          }), V.addEventListener("exit", function(Le) {
            J || _.setError({
              reason: "closed_by_user"
            });
          }), _.promise;
        },
        logout: function(v) {
          var _ = k(), B = i.createLogoutUrl(v), K = g(B, "_blank", "location=no,hidden=yes,clearcache=yes"), V;
          return K.addEventListener("loadstart", function(ie) {
            ie.url.indexOf(d()) == 0 && K.close();
          }), K.addEventListener("loaderror", function(ie) {
            ie.url.indexOf(d()) == 0 || (V = !0), K.close();
          }), K.addEventListener("exit", function(ie) {
            V ? _.setError() : (i.clearToken(), _.setSuccess());
          }), _.promise;
        },
        register: function(v) {
          var _ = k(), B = i.createRegisterUrl(), K = Y(v), V = g(B, "_blank", K);
          return V.addEventListener("loadstart", function(ie) {
            if (ie.url.indexOf(d()) == 0) {
              V.close();
              var J = Ee(ie.url);
              Q(J, _);
            }
          }), _.promise;
        },
        accountManagement: function() {
          var v = i.createAccountUrl();
          if (typeof v < "u") {
            var _ = g(v, "_blank", "location=no");
            _.addEventListener("loadstart", function(B) {
              B.url.indexOf(d()) == 0 && _.close();
            });
          } else
            throw "Not supported by the OIDC server";
        },
        redirectUri: function(v) {
          return d();
        }
      };
    }
    if (m == "cordova-native")
      return T.enable = !1, {
        login: async function(v) {
          var _ = k(), B = await i.createLoginUrl(v);
          return universalLinks.subscribe("keycloak", function(K) {
            universalLinks.unsubscribe("keycloak"), window.cordova.plugins.browsertab.close();
            var V = Ee(K.url);
            Q(V, _);
          }), window.cordova.plugins.browsertab.openUrl(B), _.promise;
        },
        logout: function(v) {
          var _ = k(), B = i.createLogoutUrl(v);
          return universalLinks.subscribe("keycloak", function(K) {
            universalLinks.unsubscribe("keycloak"), window.cordova.plugins.browsertab.close(), i.clearToken(), _.setSuccess();
          }), window.cordova.plugins.browsertab.openUrl(B), _.promise;
        },
        register: function(v) {
          var _ = k(), B = i.createRegisterUrl(v);
          return universalLinks.subscribe("keycloak", function(K) {
            universalLinks.unsubscribe("keycloak"), window.cordova.plugins.browsertab.close();
            var V = Ee(K.url);
            Q(V, _);
          }), window.cordova.plugins.browsertab.openUrl(B), _.promise;
        },
        accountManagement: function() {
          var v = i.createAccountUrl();
          if (typeof v < "u")
            window.cordova.plugins.browsertab.openUrl(v);
          else
            throw "Not supported by the OIDC server";
        },
        redirectUri: function(v) {
          return v && v.redirectUri ? v.redirectUri : i.redirectUri ? i.redirectUri : "http://localhost";
        }
      };
    throw "invalid adapter type: " + m;
  }
  var Ae = function() {
    if (!(this instanceof Ae))
      return new Ae();
    localStorage.setItem("kc-test", "test"), localStorage.removeItem("kc-test");
    var m = this;
    function g() {
      for (var q = (/* @__PURE__ */ new Date()).getTime(), G = 0; G < localStorage.length; G++) {
        var Y = localStorage.key(G);
        if (Y && Y.indexOf("kc-callback-") == 0) {
          var d = localStorage.getItem(Y);
          if (d)
            try {
              var v = JSON.parse(d).expires;
              (!v || v < q) && localStorage.removeItem(Y);
            } catch {
              localStorage.removeItem(Y);
            }
        }
      }
    }
    m.get = function(q) {
      if (q) {
        var G = "kc-callback-" + q, Y = localStorage.getItem(G);
        return Y && (localStorage.removeItem(G), Y = JSON.parse(Y)), g(), Y;
      }
    }, m.add = function(q) {
      g();
      var G = "kc-callback-" + q.state;
      q.expires = (/* @__PURE__ */ new Date()).getTime() + 3600 * 1e3, localStorage.setItem(G, JSON.stringify(q));
    };
  }, X = function() {
    if (!(this instanceof X))
      return new X();
    var m = this;
    m.get = function(Y) {
      if (Y) {
        var d = q("kc-callback-" + Y);
        if (G("kc-callback-" + Y, "", g(-100)), d)
          return JSON.parse(d);
      }
    }, m.add = function(Y) {
      G("kc-callback-" + Y.state, JSON.stringify(Y), g(60));
    }, m.removeItem = function(Y) {
      G(Y, "", g(-100));
    };
    var g = function(Y) {
      var d = /* @__PURE__ */ new Date();
      return d.setTime(d.getTime() + Y * 60 * 1e3), d;
    }, q = function(Y) {
      for (var d = Y + "=", v = document.cookie.split(";"), _ = 0; _ < v.length; _++) {
        for (var B = v[_]; B.charAt(0) == " "; )
          B = B.substring(1);
        if (B.indexOf(d) == 0)
          return B.substring(d.length, B.length);
      }
      return "";
    }, G = function(Y, d, v) {
      var _ = Y + "=" + d + "; expires=" + v.toUTCString() + "; ";
      document.cookie = _;
    };
  };
  function ae() {
    try {
      return new Ae();
    } catch {
    }
    return new X();
  }
  function ce(m) {
    return function() {
      i.enableLogging && m.apply(console, Array.prototype.slice.call(arguments));
    };
  }
}
function $1(c) {
  const i = String.fromCodePoint(...c);
  return btoa(i);
}
async function F1(c) {
  const f = new TextEncoder().encode(c);
  if (typeof crypto > "u" || typeof crypto.subtle > "u")
    throw new Error("Web Crypto API is not available.");
  return await crypto.subtle.digest("SHA-256", f);
}
function ms(c) {
  const [i, f] = c.split(".");
  if (typeof f != "string")
    throw new Error("Unable to decode token, payload not found.");
  let r;
  try {
    r = W1(f);
  } catch (b) {
    throw new Error("Unable to decode token, payload is not a valid Base64URL value.", { cause: b });
  }
  try {
    return JSON.parse(r);
  } catch (b) {
    throw new Error("Unable to decode token, payload is not a valid JSON value.", { cause: b });
  }
}
function W1(c) {
  let i = c.replaceAll("-", "+").replaceAll("_", "/");
  switch (i.length % 4) {
    case 0:
      break;
    case 2:
      i += "==";
      break;
    case 3:
      i += "=";
      break;
    default:
      throw new Error("Input is not of the correct length.");
  }
  try {
    return P1(i);
  } catch {
    return atob(i);
  }
}
function P1(c) {
  return decodeURIComponent(atob(c).replace(/(.)/g, (i, f) => {
    let r = f.charCodeAt(0).toString(16).toUpperCase();
    return r.length < 2 && (r = "0" + r), "%" + r;
  }));
}
function zv(c) {
  return typeof c == "object" && c !== null;
}
function eS() {
  const c = document.getElementById("environment");
  return c?.textContent ? JSON.parse(c.textContent) : { authServerUrl: "http://localhost:8080", realm: "docflow", clientId: "core-accounts", baseUrl: window.location.origin + "/" };
}
const Du = eS(), Ng = Du.authServerUrl.replace(/\/+$/, ""), wg = Du.realm, kn = new Ag({ url: Ng, realm: wg, clientId: Du.clientId }), pc = new URL(Du.baseUrl).pathname.replace(/\/?$/, "/"), Og = "docflow-account-referrer", hs = new URLSearchParams(window.location.search);
hs.get("referrer_uri") && sessionStorage.setItem(Og, JSON.stringify({ url: hs.get("referrer_uri"), name: hs.get("referrer") ?? "DocFlow" }));
const tS = (() => {
  try {
    return JSON.parse(sessionStorage.getItem(Og) ?? "null");
  } catch {
    return null;
  }
})(), lS = Du.referrerUrl || tS?.url || void 0 || "http://localhost:3010/all-products";
let Cv;
function nS() {
  return Cv ??= kn.init({ onLoad: "login-required", pkceMethod: "S256", checkLoginIframe: !1 }), Cv;
}
async function Da(c, i = {}) {
  await kn.updateToken(30).catch(() => kn.login());
  const f = await fetch(`${Ng}/realms/${wg}/account${c}`, {
    ...i,
    headers: { Authorization: `Bearer ${kn.token}`, Accept: "application/json", ...i.body ? { "Content-Type": "application/json" } : {} }
  });
  if (!f.ok) {
    const r = await f.json().catch(() => ({})), b = r.errors?.[0]?.errorMessage ?? r.errorMessage;
    throw new Error(b || `Request failed (${f.status})`);
  }
  return f.status === 204 ? void 0 : await f.json().catch(() => {
  });
}
const aS = () => Da("/"), uS = (c) => Da("/", { method: "POST", body: JSON.stringify(c) }), iS = () => Da("/sessions"), cS = (c) => Da(`/sessions/${encodeURIComponent(c)}`, { method: "DELETE" }), oS = () => Da("/sessions?current=false", { method: "DELETE" });
async function rS() {
  return (await Da("/credentials")).find((f) => f.type === "password")?.credentials?.[0]?.createdDate ?? null;
}
const sS = () => kn.login({ action: "UPDATE_PASSWORD", redirectUri: window.location.href });
function Us({ title: c, description: i }) {
  return /* @__PURE__ */ w.jsxs("header", { className: "mb-6", children: [
    /* @__PURE__ */ w.jsx("h1", { className: "text-2xl font-medium tracking-tight text-foreground", children: c }),
    /* @__PURE__ */ w.jsx("p", { className: "mt-1 text-sm text-muted-foreground", children: i })
  ] });
}
function Ms({ title: c, description: i, action: f, children: r, className: b }) {
  return /* @__PURE__ */ w.jsxs("section", { className: Fe("overflow-hidden rounded-2xl border border-border bg-card shadow-sm", b), children: [
    (c || f) && /* @__PURE__ */ w.jsxs("div", { className: "flex items-start justify-between gap-4 border-b border-border px-6 py-5", children: [
      /* @__PURE__ */ w.jsxs("div", { children: [
        c && /* @__PURE__ */ w.jsx("h2", { className: "text-lg font-medium text-foreground", children: c }),
        i && /* @__PURE__ */ w.jsx("p", { className: "mt-1 text-sm text-muted-foreground", children: i })
      ] }),
      f
    ] }),
    r
  ] });
}
function Sc({ children: c }) {
  return /* @__PURE__ */ w.jsx("p", { role: "alert", className: "rounded-xl border border-destructive-border bg-destructive-soft px-4 py-3 text-sm text-destructive", children: c });
}
function Ds() {
  return /* @__PURE__ */ w.jsx("div", { "aria-busy": "true", className: "h-48 animate-pulse rounded-2xl border border-border bg-muted" });
}
const Es = (c) => new Date(c).toLocaleString(void 0, { dateStyle: "medium", timeStyle: "short" });
function mc({ label: c, value: i }) {
  return /* @__PURE__ */ w.jsxs("div", { children: [
    /* @__PURE__ */ w.jsx("dt", { className: "text-xs text-muted-foreground", children: c }),
    /* @__PURE__ */ w.jsx("dd", { className: "mt-1 break-words text-[15px] text-foreground", children: i || "-" })
  ] });
}
function fS() {
  const [c, i] = L.useState(null), [f, r] = L.useState(null), [b, T] = L.useState(!1), [C, R] = L.useState(""), [j, O] = L.useState(""), [U, p] = L.useState(!1), [H, I] = L.useState(!1);
  if (L.useEffect(() => {
    aS().then(i, (ee) => r(ee instanceof Error ? ee.message : "Could not load your profile"));
  }, []), f && !c) return /* @__PURE__ */ w.jsx(Sc, { children: f });
  if (!c) return /* @__PURE__ */ w.jsx(Ds, {});
  const $ = [c.firstName, c.lastName].filter(Boolean).join(" ") || c.username, re = () => {
    R(c.firstName ?? ""), O(c.lastName ?? ""), r(null), I(!1), T(!0);
  }, Q = C.trim().length > 0 && j.trim().length > 0, se = async (ee) => {
    if (ee.preventDefault(), !(!Q || U)) {
      p(!0), r(null);
      try {
        const ge = { ...c, firstName: C.trim(), lastName: j.trim() };
        await uS(ge), i(ge), T(!1), I(!0);
      } catch (ge) {
        r(ge instanceof Error ? ge.message : "Could not save your changes");
      } finally {
        p(!1);
      }
    }
  };
  return /* @__PURE__ */ w.jsxs(w.Fragment, { children: [
    /* @__PURE__ */ w.jsx(Us, { title: "Profile", description: "Your personal information across all DocFlow products." }),
    H && /* @__PURE__ */ w.jsx("p", { role: "status", className: "mb-4 rounded-xl border border-success-border bg-success-soft px-4 py-3 text-sm text-success", children: "Your profile was updated." }),
    /* @__PURE__ */ w.jsxs(Ms, { children: [
      /* @__PURE__ */ w.jsxs("div", { className: "flex items-center justify-between gap-4 p-6", children: [
        /* @__PURE__ */ w.jsxs("div", { className: "flex min-w-0 items-center gap-4", children: [
          /* @__PURE__ */ w.jsx(Cg, { name: $, className: "size-16 text-xl" }),
          /* @__PURE__ */ w.jsxs("div", { className: "min-w-0", children: [
            /* @__PURE__ */ w.jsx("p", { className: "truncate text-xl font-medium text-foreground", children: $ }),
            /* @__PURE__ */ w.jsxs("p", { className: "flex items-center gap-2 truncate text-sm text-muted-foreground", children: [
              c.email,
              c.emailVerified && /* @__PURE__ */ w.jsx(zg, { variant: "success", children: "Verified" })
            ] })
          ] })
        ] }),
        !b && /* @__PURE__ */ w.jsx(Hn, { type: "button", onClick: re, className: "h-11 shrink-0", children: "Edit" })
      ] }),
      /* @__PURE__ */ w.jsx("div", { className: "border-t border-border px-6 py-6", children: b ? /* @__PURE__ */ w.jsxs("form", { onSubmit: se, className: "grid max-w-xl gap-5", children: [
        /* @__PURE__ */ w.jsxs("div", { className: "grid gap-5 sm:grid-cols-2", children: [
          /* @__PURE__ */ w.jsxs("div", { className: "grid gap-1.5", children: [
            /* @__PURE__ */ w.jsx(vc, { htmlFor: "first", children: "First name" }),
            /* @__PURE__ */ w.jsx(hc, { id: "first", autoFocus: !0, value: C, onChange: (ee) => R(ee.target.value), autoComplete: "given-name" })
          ] }),
          /* @__PURE__ */ w.jsxs("div", { className: "grid gap-1.5", children: [
            /* @__PURE__ */ w.jsx(vc, { htmlFor: "last", children: "Last name" }),
            /* @__PURE__ */ w.jsx(hc, { id: "last", value: j, onChange: (ee) => O(ee.target.value), autoComplete: "family-name" })
          ] })
        ] }),
        /* @__PURE__ */ w.jsxs("div", { className: "grid gap-1.5", children: [
          /* @__PURE__ */ w.jsx(vc, { htmlFor: "email", children: "Email" }),
          /* @__PURE__ */ w.jsx(hc, { id: "email", value: c.email ?? "", disabled: !0, readOnly: !0 }),
          /* @__PURE__ */ w.jsx("p", { className: "text-xs text-muted-foreground", children: "Your email is your sign-in name and can't be changed here." })
        ] }),
        f && /* @__PURE__ */ w.jsx(Sc, { children: f }),
        /* @__PURE__ */ w.jsxs("div", { className: "flex gap-3", children: [
          /* @__PURE__ */ w.jsx(Hn, { type: "submit", disabled: !Q || U, children: U ? "Saving…" : "Save changes" }),
          /* @__PURE__ */ w.jsx(Hn, { type: "button", variant: "ghost", onClick: () => T(!1), disabled: U, children: "Cancel" })
        ] })
      ] }) : /* @__PURE__ */ w.jsxs("dl", { className: "grid gap-x-8 gap-y-6 sm:grid-cols-2", children: [
        /* @__PURE__ */ w.jsx(mc, { label: "First name", value: c.firstName }),
        /* @__PURE__ */ w.jsx(mc, { label: "Last name", value: c.lastName }),
        /* @__PURE__ */ w.jsx(mc, { label: "Email", value: c.email }),
        /* @__PURE__ */ w.jsx(mc, { label: "Username", value: c.username })
      ] }) })
    ] })
  ] });
}
function dS() {
  const [c, i] = L.useState(void 0), [f, r] = L.useState(null);
  return L.useEffect(() => {
    rS().then(i, (b) => r(b instanceof Error ? b.message : "Could not load security details"));
  }, []), /* @__PURE__ */ w.jsxs(w.Fragment, { children: [
    /* @__PURE__ */ w.jsx(Us, { title: "Security", description: "Keep your account safe." }),
    f && /* @__PURE__ */ w.jsx(Sc, { children: f }),
    c === void 0 && !f ? /* @__PURE__ */ w.jsx(Ds, {}) : /* @__PURE__ */ w.jsx(Ms, { title: "Password", description: "Use a strong password you don't use anywhere else.", children: /* @__PURE__ */ w.jsxs("div", { className: "flex flex-wrap items-center justify-between gap-4 px-6 py-5", children: [
      /* @__PURE__ */ w.jsxs("div", { className: "flex items-center gap-4", children: [
        /* @__PURE__ */ w.jsx("span", { className: "grid size-11 place-items-center rounded-full bg-accent text-accent-foreground", children: /* @__PURE__ */ w.jsx(Fb, { className: "size-5", "aria-hidden": "true" }) }),
        /* @__PURE__ */ w.jsxs("div", { children: [
          /* @__PURE__ */ w.jsx("p", { className: "font-medium text-foreground", children: "Password" }),
          /* @__PURE__ */ w.jsx("p", { className: "text-sm text-muted-foreground", children: c ? `Last changed ${Es(c)}` : "No password set" })
        ] })
      ] }),
      /* @__PURE__ */ w.jsx(Hn, { type: "button", variant: "outline", onClick: () => {
        sS();
      }, children: "Change password" })
    ] }) })
  ] });
}
function mS() {
  const [c, i] = L.useState(null), [f, r] = L.useState(null), [b, T] = L.useState(null), C = L.useCallback(() => iS().then(i, (O) => r(O instanceof Error ? O.message : "Could not load sessions")), []);
  L.useEffect(() => {
    C();
  }, [C]);
  const R = async (O, U) => {
    T(O), r(null);
    try {
      await U(), await C();
    } catch (p) {
      r(p instanceof Error ? p.message : "Something went wrong");
    } finally {
      T(null);
    }
  }, j = c?.filter((O) => !O.current).length ?? 0;
  return /* @__PURE__ */ w.jsxs(w.Fragment, { children: [
    /* @__PURE__ */ w.jsx(Us, { title: "Sessions", description: "Where you're signed in to DocFlow. Sign out of any device you don't recognise." }),
    f && /* @__PURE__ */ w.jsx("div", { className: "mb-4", children: /* @__PURE__ */ w.jsx(Sc, { children: f }) }),
    c ? /* @__PURE__ */ w.jsx(
      Ms,
      {
        title: "Signed-in devices",
        action: j > 0 && /* @__PURE__ */ w.jsx(Hn, { type: "button", variant: "outline", className: "h-10", disabled: b !== null, onClick: () => {
          R("all", oS);
        }, children: "Sign out all other devices" }),
        children: /* @__PURE__ */ w.jsx("ul", { className: "divide-y divide-border", children: c.map((O) => /* @__PURE__ */ w.jsxs("li", { className: "flex flex-wrap items-center justify-between gap-4 px-6 py-5", children: [
          /* @__PURE__ */ w.jsxs("div", { className: "flex items-center gap-4", children: [
            /* @__PURE__ */ w.jsx("span", { className: "grid size-11 place-items-center rounded-full bg-accent text-accent-foreground", children: /* @__PURE__ */ w.jsx(Dv, { className: "size-5", "aria-hidden": "true" }) }),
            /* @__PURE__ */ w.jsxs("div", { children: [
              /* @__PURE__ */ w.jsxs("p", { className: "flex items-center gap-2 font-medium text-foreground", children: [
                O.browser || "Unknown browser",
                O.current && /* @__PURE__ */ w.jsx(zg, { variant: "success", children: "This device" })
              ] }),
              /* @__PURE__ */ w.jsxs("p", { className: "text-sm text-muted-foreground", children: [
                O.ipAddress,
                " · Signed in ",
                Es(O.started * 1e3),
                " · Last active ",
                Es(O.lastAccess * 1e3)
              ] })
            ] })
          ] }),
          !O.current && /* @__PURE__ */ w.jsx(Hn, { type: "button", variant: "ghost", className: "h-10 text-destructive", disabled: b !== null, onClick: () => {
            R(O.id, () => cS(O.id));
          }, children: b === O.id ? "Signing out…" : "Sign out" })
        ] }, O.id)) })
      }
    ) : /* @__PURE__ */ w.jsx(Ds, {})
  ] });
}
const vs = [
  { path: "profile", label: "Profile", icon: ep, page: /* @__PURE__ */ w.jsx(fS, {}) },
  { path: "security", label: "Security", icon: Pb, page: /* @__PURE__ */ w.jsx(dS, {}) },
  { path: "sessions", label: "Sessions", icon: Dv, page: /* @__PURE__ */ w.jsx(mS, {}) }
], Av = (c) => c.replace(pc, "").replace(/\/+$/, "").split("/")[0] ?? "";
function hS() {
  const [c, i] = L.useState(Av(window.location.pathname));
  L.useEffect(() => {
    const r = () => i(Av(window.location.pathname));
    return window.addEventListener("popstate", r), () => window.removeEventListener("popstate", r);
  }, []);
  const f = L.useCallback((r) => {
    window.history.pushState(null, "", pc + r), i(r);
  }, []);
  return [c, f];
}
function gs({ children: c }) {
  return /* @__PURE__ */ w.jsx("div", { className: "df-root min-h-screen", children: c });
}
function vS() {
  const [c, i] = L.useState(!1), [f, r] = L.useState(!1), [b, T] = hS();
  if (L.useEffect(() => {
    nS().then(() => i(!0), () => r(!0));
  }, []), f)
    return /* @__PURE__ */ w.jsx(gs, { children: /* @__PURE__ */ w.jsx("p", { role: "alert", className: "p-10 text-center text-muted-foreground", children: "We couldn't reach the sign-in service. Please try again in a moment." }) });
  if (!c) return /* @__PURE__ */ w.jsx(gs, { children: /* @__PURE__ */ w.jsx("div", { className: "min-h-screen", "aria-busy": "true" }) });
  const C = kn.tokenParsed, R = [C?.given_name, C?.family_name].filter(Boolean).join(" ") || C?.preferred_username || C?.email || "Account", j = vs.find((O) => O.path === b) ?? vs[0];
  return /* @__PURE__ */ w.jsxs(gs, { children: [
    /* @__PURE__ */ w.jsxs("header", { className: "sticky top-0 z-10 flex h-16 items-center justify-between border-b border-border bg-background px-4 sm:px-6", children: [
      /* @__PURE__ */ w.jsxs("div", { className: "flex items-center gap-4", children: [
        /* @__PURE__ */ w.jsx(I1, { className: "[&_svg]:size-8 [&_span]:text-2xl" }),
        /* @__PURE__ */ w.jsx("span", { className: "hidden h-6 w-px bg-border sm:block" }),
        /* @__PURE__ */ w.jsx("span", { className: "hidden text-sm font-medium text-muted-foreground sm:block", children: "Account" })
      ] }),
      /* @__PURE__ */ w.jsxs("div", { className: "flex items-center gap-2 sm:gap-4", children: [
        /* @__PURE__ */ w.jsxs("a", { href: lS, className: "hidden items-center gap-1.5 rounded-full px-3 py-2 text-sm font-medium text-primary hover:bg-accent sm:flex", children: [
          /* @__PURE__ */ w.jsx(Ib, { className: "size-4 rtl:rotate-180", "aria-hidden": "true" }),
          "Back to DocFlow"
        ] }),
        /* @__PURE__ */ w.jsx("span", { className: "hidden text-sm text-foreground md:block", children: R }),
        /* @__PURE__ */ w.jsx(Cg, { name: R, className: "size-9" })
      ] })
    ] }),
    /* @__PURE__ */ w.jsxs("div", { className: "flex min-h-[calc(100vh-4rem)] flex-col md:flex-row", children: [
      /* @__PURE__ */ w.jsx("aside", { className: "shrink-0 bg-brand text-brand-foreground md:w-64", children: /* @__PURE__ */ w.jsxs("nav", { "aria-label": "Account", className: "flex gap-1 overflow-x-auto p-3 md:sticky md:top-16 md:flex-col md:p-4", children: [
        vs.map((O) => {
          const U = O.path === j.path;
          return /* @__PURE__ */ w.jsxs(
            "a",
            {
              href: pc + O.path,
              "aria-current": U ? "page" : void 0,
              onClick: (p) => {
                p.preventDefault(), T(O.path);
              },
              className: Fe(
                "flex items-center gap-3 whitespace-nowrap rounded-xl px-4 py-3 text-[15px] outline-none transition focus-visible:outline-2 focus-visible:outline-ring",
                U ? "bg-white/10 font-medium text-white" : "text-brand-muted hover:bg-white/5 hover:text-white"
              ),
              children: [
                /* @__PURE__ */ w.jsx(O.icon, { className: Fe("size-5", U && "text-[#c4aef5]"), "aria-hidden": "true" }),
                O.label
              ]
            },
            O.path
          );
        }),
        /* @__PURE__ */ w.jsxs(
          "button",
          {
            type: "button",
            onClick: () => {
              kn.logout({ redirectUri: window.location.origin + pc });
            },
            className: "mt-auto flex items-center gap-3 whitespace-nowrap rounded-xl px-4 py-3 text-[15px] text-brand-muted outline-none transition hover:bg-white/5 hover:text-white focus-visible:outline-2 focus-visible:outline-ring md:mt-6",
            children: [
              /* @__PURE__ */ w.jsx(Wb, { className: "size-5", "aria-hidden": "true" }),
              "Sign out"
            ]
          }
        )
      ] }) }),
      /* @__PURE__ */ w.jsx("main", { className: "min-w-0 flex-1 bg-muted px-4 py-8 sm:px-8", children: /* @__PURE__ */ w.jsx("div", { className: "mx-auto max-w-3xl", children: j.page }) })
    ] })
  ] });
}
Bb.createRoot(document.getElementById("root")).render(
  /* @__PURE__ */ w.jsx(L.StrictMode, { children: /* @__PURE__ */ w.jsx(vS, {}) })
);
