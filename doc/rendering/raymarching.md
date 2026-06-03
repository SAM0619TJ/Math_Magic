# Raymarching（光线步进）完全指南

> SDF 的自然延伸 —— 不靠三角形，用数学直接渲染 3D 场景。

---

## 1. 核心思想

```
传统光栅化:  顶点 → 三角形 → 投影 → 片段着色
Raymarching: 屏幕像素 → 发射射线 → 一步步沿射线走 → SDF 测距 → 命中表面
```

每条射线 = 从摄像机穿过像素的 3D 直线。每步用 SDF 问"离最近的物体还有多远"，然后安全地前进该距离。

---

## 2. 摄像机模型

### 2.1 针孔摄像机

```glsl
vec3 getRayDirection(vec2 uv, vec3 camPos, vec3 camTarget) {
    vec3 forward = normalize(camTarget - camPos);
    vec3 right   = normalize(cross(forward, vec3(0.0, 1.0, 0.0)));
    vec3 up      = cross(right, forward);

    float fov = 1.5; // 视场角控制
    return normalize(uv.x * right + uv.y * up + fov * forward);
}
```

### 2.2 另一种常用写法（lookAt）

```glsl
mat3 setCamera(vec3 eye, vec3 center, float zoom) {
    vec3 f = normalize(center - eye);
    vec3 r = normalize(cross(f, vec3(0.0, 1.0, 0.0)));
    vec3 u = cross(r, f);
    // 返回旋转矩阵
    return mat3(r, u, -f);
}
```

---

## 3. 核心步进循环：Sphere Tracing

### 3.1 算法

```glsl
float rayMarch(vec3 ro, vec3 rd) {
    float t = 0.0; // 从原点出发的距离
    for (int i = 0; i < MAX_STEPS; i++) {
        vec3 p = ro + rd * t;
        float d = sceneSDF(p);    // 问 SDF：最近的表面有多远？
        if (d < EPSILON) return t;  // 命中
        if (t > MAX_DIST)  break;   // 超出范围
        t += d;                     // 安全前进 d
    }
    return -1.0; // 未命中
}
```

### 3.2 为什么叫 Sphere Tracing？

每次前进距离 = `sceneSDF(p)` → 相当于以当前点为球心、d 为半径画球 → 球内绝对没有物体 → 安全跳过去。

```
射线 ──●────●────●────●──→
       │↔d↔│↔d↔│↔d↔│
       ╰ 球 ╯   命中!
         (球内空)
```

### 3.3 对比：固定步长 vs Sphere Tracing

| | 固定步长 | Sphere Tracing |
|---|---|---|
| 步长 | 恒定 | 动态 = 到最近表面的距离 |
| 安全性 | 可能穿透薄物体 | 永远不会穿透 |
| 速度 | 在空旷区域浪费步数 | 大步跳过空旷区域 |
| 精度 | 取决于步长 | 自适应 |

---

## 4. SDF 场景搭建

```glsl
float sceneSDF(vec3 p) {
    float sphere   = length(p - vec3(0.0, 0.0, 0.0)) - 0.5;
    float box      = sdBox(p - vec3(1.0, 0.0, 0.0), vec3(0.3));
    float ground   = p.y + 0.6;
    return min(min(sphere, box), ground); // 并集
}
```

---

## 5. 法线计算

从 SDF 求法线：梯度 = 法线方向。

### 5.1 中心差分（6 采样）

```glsl
vec3 calcNormal(vec3 p) {
    float eps = 0.001;
    return normalize(vec3(
        sceneSDF(p + vec3(eps, 0.0, 0.0)) - sceneSDF(p - vec3(eps, 0.0, 0.0)),
        sceneSDF(p + vec3(0.0, eps, 0.0)) - sceneSDF(p - vec3(0.0, eps, 0.0)),
        sceneSDF(p + vec3(0.0, 0.0, eps)) - sceneSDF(p - vec3(0.0, 0.0, eps))
    ));
}
```

### 5.2 四点差分（4 采样，更快）

```glsl
vec3 calcNormal(vec3 p) {
    float eps = 0.001;
    vec2 k = vec2(1.0, -1.0);
    return normalize(
        k.xyy * sceneSDF(p + k.xyy * eps) +
        k.yyx * sceneSDF(p + k.yyx * eps) +
        k.yxy * sceneSDF(p + k.yxy * eps) +
        k.xxx * sceneSDF(p + k.xxx * eps)
    );
}
```

---

## 6. 软阴影

从表面点向光源方向再发射一条射线，SDF 值越小阴影越软。

```glsl
float softShadow(vec3 ro, vec3 rd, float mint, float maxt, float k) {
    float res = 1.0;
    float t = mint;
    for (int i = 0; i < 64; i++) {
        float h = sceneSDF(ro + rd * t);
        if (h < 0.001) return 0.0;           // 被遮挡
        res = min(res, k * h / t);            // 软阴影公式
        if (t > maxt) break;
        t += h;
    }
    return res;
}
```

| k 值 | 效果 |
|------|------|
| 2 | 非常软的阴影 |
| 8 | 适中的软影 |
| 32 | 接近硬阴影 |

---

## 7. 环境光遮蔽 (AO)

从表面点向法线方向的半球随机采样：

```glsl
float ambientOcclusion(vec3 p, vec3 n) {
    float occ = 0.0;
    float sca = 1.0;
    for (int i = 0; i < 5; i++) {
        float h = 0.01 + 0.12 * float(i) / 4.0;
        float d = sceneSDF(p + h * n);
        occ += (h - d) * sca;
        sca *= 0.95;
    }
    return clamp(1.0 - 3.0 * occ, 0.0, 1.0);
}
```

---

## 8. 完整渲染循环模板

```glsl
void main() {
    vec2 uv = (gl_FragCoord.xy - 0.5 * u_resolution.xy) / u_resolution.y;

    // 1. 摄像机
    vec3 ro = vec3(0.0, 1.0, 5.0);
    vec3 rd = normalize(vec3(uv, -1.5));

    // 2. Raymarch
    float t = rayMarch(ro, rd);
    vec3 color;

    if (t < 0.0) {
        color = vec3(0.3, 0.5, 0.9); // 天空
    } else {
        vec3 p = ro + rd * t;
        vec3 n = calcNormal(p);
        vec3 l = normalize(vec3(1.0, 2.0, -1.0));

        // 3. 光照
        float diff = max(dot(n, l), 0.0);
        float shadow = softShadow(p + n * 0.01, l, 0.02, 5.0, 8.0);
        float ao = ambientOcclusion(p, n);

        color = vec3(0.8) * diff * shadow * ao;
    }

    gl_FragColor = vec4(color, 1.0);
}
```

---

## 9. 高度图步进 vs Sphere Tracing

你的 `sea.frag` 用了一种特殊形式：

| | Sphere Tracing | Height-map Tracing (sea.frag) |
|---|---|---|
| 场景定义 | 任意 3D SDF | 高度场 $y = h(x,z)$ |
| 步进策略 | 步长 = 到最近表面距离 | 二分法 / Secant Method |
| 适用场景 | 任意 3D 形状 | 地形、海面 |
| 速度 | 慢（每步调 SDF） | 快（32 步即可收敛） |
| 能否处理悬垂 | ✅ | ❌（高度场只能单值） |

---

## 10. 常见参数调优

| 参数 | 典型值 | 说明 |
|------|--------|------|
| `MAX_STEPS` | 64-256 | 越多越精确越慢 |
| `MAX_DIST` | 50-200 | 最远能看到多远 |
| `EPSILON` | 0.001 | 命中判定精度 |
| 法线 `eps` | 0.001-0.01 | 太小→数值误差，太大→模糊 |
| 软阴影 `k` | 4-32 | 越小越软 |

---

## 11. 进阶技巧

- **用 `fwidth` 自适应 EPSILON**：远处自动增大精度阈值
- **多次步进 + 二分细化**：先用大步长找到区间，再用二分法精确求交
- **包围盒加速**：先用 AABB SDF 剔除远处物体
- **Mandelbulb**：把分形当 SDF 用，ray march 纯分形世界

---

*最后更新：2026-06-03*
