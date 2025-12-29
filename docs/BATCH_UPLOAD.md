# 批量上传凭证功能说明

## 功能概述

批量上传功能允许用户一次性上传多个 OAuth 凭证文件或 ZIP 压缩包，大大提高了配置效率。

## 功能特性

### 1. 支持的文件格式
- **单个文件**: `.json`, `.txt`, `.key`, `.pem`, `.p12`, `.pfx`
- **压缩包**: `.zip`（自动解压并处理其中的凭证文件）

### 2. 上传限制
- 最多同时上传 **50 个文件**
- 单个文件最大 **50MB**
- ZIP 文件会自动解压并验证其中的凭证文件

### 3. 支持的提供商类型
- Gemini CLI OAuth
- Gemini Antigravity
- Kiro OAuth
- Qwen OAuth
- OpenAI Custom
- Claude Custom

## 使用方法

### 前端界面操作

1. **登录管理控制台**
   - 访问 `http://localhost:3000/`
   - 使用密码登录（默认密码：`admin123`，可在 `configs/pwd` 文件中修改）

2. **进入配置管理页面**
   - 点击左侧导航栏的 "配置管理" 选项

3. **选择提供商类型**
   - 在批量上传区域，从下拉菜单中选择要上传的提供商类型

4. **选择文件**
   - **方式一**: 点击上传区域，在文件选择对话框中选择文件
   - **方式二**: 直接拖拽文件到上传区域

5. **开始上传**
   - 确认文件列表无误后，点击 "开始上传" 按钮
   - 等待上传完成，查看上传结果

6. **查看结果**
   - 上传完成后会显示详细的结果统计
   - 成功的文件会显示保存路径
   - 失败的文件会显示错误原因

### API 调用方式

#### 批量上传接口

**端点**: `POST /api/batch-upload-credentials`

**请求头**:
```
Authorization: Bearer YOUR_AUTH_TOKEN
Content-Type: multipart/form-data
```

**请求参数**:
- `provider` (string): 提供商类型（gemini, antigravity, kiro, qwen, openai, claude）
- `files` (file[]): 要上传的文件数组（最多50个）

**响应示例**:
```json
{
  "success": true,
  "message": "批量上传完成: 成功 8/10",
  "results": {
    "success": [
      {
        "filename": "credentials1.json",
        "filePath": "configs/gemini/1234567890_credentials1.json",
        "provider": "gemini"
      },
      {
        "filename": "credentials2.json",
        "filePath": "configs/gemini/1234567891_credentials2.json",
        "provider": "gemini"
      }
    ],
    "failed": [
      {
        "filename": "invalid.json",
        "error": "无效的凭证文件格式"
      }
    ],
    "total": 10
  }
}
```

#### 使用 cURL 示例

```bash
# 上传多个文件
curl -X POST http://localhost:3000/api/batch-upload-credentials \
  -H "Authorization: Bearer YOUR_AUTH_TOKEN" \
  -F "provider=gemini" \
  -F "files=@credentials1.json" \
  -F "files=@credentials2.json" \
  -F "files=@credentials3.json"

# 上传 ZIP 文件
curl -X POST http://localhost:3000/api/batch-upload-credentials \
  -H "Authorization: Bearer YOUR_AUTH_TOKEN" \
  -F "provider=gemini" \
  -F "files=@credentials.zip"
```

#### 使用 Python 示例

```python
import requests

url = "http://localhost:3000/api/batch-upload-credentials"
headers = {
    "Authorization": "Bearer YOUR_AUTH_TOKEN"
}

files = [
    ('files', ('credentials1.json', open('credentials1.json', 'rb'), 'application/json')),
    ('files', ('credentials2.json', open('credentials2.json', 'rb'), 'application/json')),
    ('files', ('credentials3.json', open('credentials3.json', 'rb'), 'application/json'))
]

data = {
    'provider': 'gemini'
}

response = requests.post(url, headers=headers, files=files, data=data)
print(response.json())
```

#### 使用 Node.js 示例

```javascript
const FormData = require('form-data');
const fs = require('fs');
const axios = require('axios');

const form = new FormData();
form.append('provider', 'gemini');
form.append('files', fs.createReadStream('credentials1.json'));
form.append('files', fs.createReadStream('credentials2.json'));
form.append('files', fs.createReadStream('credentials3.json'));

axios.post('http://localhost:3000/api/batch-upload-credentials', form, {
  headers: {
    ...form.getHeaders(),
    'Authorization': 'Bearer YOUR_AUTH_TOKEN'
  }
})
.then(response => {
  console.log(response.data);
})
.catch(error => {
  console.error(error);
});
```

## ZIP 文件处理

### ZIP 文件结构要求

ZIP 文件可以包含以下结构：

```
credentials.zip
├── credentials1.json
├── credentials2.json
├── subfolder/
│   ├── credentials3.json
│   └── credentials4.json
└── credentials5.json
```

### 处理规则

1. **自动解压**: 系统会自动解压 ZIP 文件
2. **递归扫描**: 会扫描 ZIP 中的所有子目录
3. **文件验证**: 每个文件都会进行格式验证
4. **跳过无效文件**: 
   - 隐藏文件（以 `.` 开头）
   - 系统文件（如 `__MACOSX`）
   - 不支持的文件格式
5. **独立处理**: 每个文件的成功或失败不影响其他文件

## 凭证文件验证

### 验证规则

系统会根据提供商类型验证凭证文件的格式：

#### Gemini / Antigravity
```json
{
  "type": "authorized_user",
  "client_id": "...",
  "client_secret": "...",
  "refresh_token": "..."
}
```

#### Kiro
```json
{
  "refreshToken": "...",
  "region": "us-east-1"
}
```

#### Qwen
```json
{
  "refresh_token": "...",
  "access_token": "..."
}
```

### 验证失败原因

- 文件格式不是有效的 JSON
- 缺少必需的字段
- 字段值为空或格式不正确

## 文件存储

### 存储路径规则

上传的文件会根据提供商类型存储到不同的目录：

- **Gemini**: `configs/gemini/`
- **Antigravity**: `configs/antigravity/`
- **Kiro**: `configs/kiro/{timestamp}_{filename}/` （每个文件独立目录）
- **Qwen**: `configs/qwen/`
- **OpenAI**: `configs/openai/`
- **Claude**: `configs/claude/`

### 文件命名规则

为避免文件名冲突，系统会自动添加时间戳前缀：

```
原始文件名: credentials.json
存储文件名: 1703123456789_credentials.json
```

## 自动关联

上传成功后，系统会：

1. **自动扫描**: 扫描 `configs/` 目录下的新文件
2. **自动关联**: 将未关联的凭证文件自动添加到提供商池
3. **健康检查**: 对新添加的提供商进行健康检查
4. **实时更新**: 前端界面实时显示更新结果

## 错误处理

### 常见错误及解决方案

| 错误信息 | 原因 | 解决方案 |
|---------|------|---------|
| 无效的凭证文件格式 | JSON 格式错误或缺少必需字段 | 检查文件内容是否符合格式要求 |
| 文件数量超过限制 | 超过50个文件 | 分批上传或使用 ZIP 压缩 |
| 文件大小超过限制 | 单个文件超过50MB | 检查文件是否正确 |
| 不支持的文件类型 | 文件扩展名不在支持列表中 | 使用支持的文件格式 |
| 未授权访问 | Token 无效或过期 | 重新登录获取新 Token |

## 最佳实践

### 1. 批量上传前的准备

- **文件命名**: 使用有意义的文件名，便于识别
- **文件组织**: 将同类型的凭证放在同一个 ZIP 文件中
- **文件验证**: 上传前先验证 JSON 格式是否正确

### 2. 使用 ZIP 压缩包

- **优势**: 
  - 减少上传次数
  - 保持文件组织结构
  - 节省网络带宽
- **建议**: 
  - 每个 ZIP 包含同一提供商的凭证
  - 避免包含过多文件（建议不超过30个）

### 3. 错误处理

- **查看详细结果**: 上传完成后仔细查看失败的文件及原因
- **重新上传**: 修复失败的文件后可以单独重新上传
- **日志查看**: 在实时日志页面查看详细的处理过程

### 4. 安全建议

- **定期更换密码**: 定期修改管理控制台密码
- **Token 管理**: Token 有效期为1小时，过期后需重新登录
- **文件清理**: 上传成功后可以删除本地的临时文件

## 故障排查

### 上传失败

1. **检查网络连接**: 确保能访问服务器
2. **检查 Token**: 确认 Token 未过期
3. **检查文件**: 确认文件格式正确
4. **查看日志**: 在实时日志页面查看详细错误信息

### 文件未自动关联

1. **手动刷新**: 点击 "自动关联oauth" 按钮
2. **检查文件路径**: 确认文件在正确的目录下
3. **检查文件格式**: 确认文件内容符合要求

### 性能问题

1. **分批上传**: 如果文件过多，建议分批上传
2. **使用 ZIP**: 多个小文件建议打包成 ZIP
3. **避免大文件**: 单个文件不要超过 10MB

## 技术实现

### 后端实现

- **框架**: Node.js + HTTP 原生模块
- **文件处理**: Multer (多文件上传)
- **ZIP 处理**: AdmZip (ZIP 解压)
- **验证**: 自定义 JSON 格式验证

### 前端实现

- **拖拽上传**: HTML5 Drag and Drop API
- **文件预览**: FileReader API
- **进度显示**: 实时更新上传进度
- **结果展示**: 详细的成功/失败统计

## 更新日志

### v1.0.0 (2025-01-XX)
- ✨ 新增批量上传功能
- ✨ 支持 ZIP 文件自动解压
- ✨ 支持拖拽上传
- ✨ 实时显示上传进度和结果
- ✨ 自动验证凭证文件格式
- ✨ 自动关联到提供商池

## 反馈与支持

如有问题或建议，请通过以下方式联系：

- GitHub Issues: [项目地址]
- 微信群: 扫描管理控制台中的二维码
- Email: [联系邮箱]
