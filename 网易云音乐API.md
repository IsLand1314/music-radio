

AppID：b3010d00000000002806736a01b999f3			AppSecret：ded30ecaae0ae0912208b8dbce412b95

Pubkey：MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEAtJOFP5DYR32o7wPs2vN9kGF0NhILQ1GGsPYlanvJxkT8BX+HkFzd1neoIrXBxG47BgR9SUxXB85Xbtbn3oNMz86UWcn/O8EBscBq/y38/8XObmxUoHQlv3jZl2f0UUap47WQtiuWOBwIwSWcGptkwsxzMsZXC4g9Cq3RiC7qSHOjOBsKQz/gagJdXcdZzOQkUQj+UGYIHtT8ys3lzUKXcDMkZJOucTkO73mDdARtQzwbgrpKqu2Ff9D80m3l0jtsrTGLXalahaGBKpfAR0NfP2tbwv2Th9HrJ5BpjVR7cJooWwoTrKnBnDGxm9WExX2NOCHLhZbNT8ZgRZW3O0qtDwIDAQAB

Privatekey：MIIEvQIBADANBgkqhkiG9w0BAQEFAASCBKcwggSjAgEAAoIBAQC0k4U/kNhHfajvA+za832QYXQ2EgtDUYaw9iVqe8nGRPwFf4eQXN3Wd6gitcHEbjsGBH1JTFcHzldu1ufeg0zPzpRZyf87wQGxwGr/Lfz/xc5ubFSgdCW/eNmXZ/RRRqnjtZC2K5Y4HAjBJZwam2TCzHMyxlcLiD0KrdGILupIc6M4GwpDP+BqAl1dx1nM5CRRCP5QZgge1PzKzeXNQpdwMyRkk65xOQ7veYN0BG1DPBuCukqq7YV/0PzSbeXSO2ytMYtdqVqFoYEql8BHQ18/a1vC/ZOH0esnkGmNVHtwmihbChOsqcGcMbGb1YTFfY04IcuFls1PxmBFlbc7Sq0PAgMBAAECggEASAK4VZQWm9PhxYdEMkB9p1ElvdZORYdCdlmCrEc3POkPs8WasxhFoxxOoaDn58SppwmtSMi3wDYqKdpr1xF3VTulb3UdYp/iZBc+1Apr5TflzaVHzkDjOMshwr5C8RKD93nVfsA9BJ0xZIzyBq5HbWOI4Qu1dLTc2uBcObmz1jYTubN9aSnWymqPlYYd15kb5D0pwn8hQiZyGmhedYE4znp46xtP0ELVZu7HUAxzcPW3L/6vcnbun6BfM1m/SRLzrW7iUbydczFUZFeDHAHbOq+JnaPqZp+yMa54kTbMww1Gk/UONne4GnwHjVRL/pLuDJVx3LUjJh7nEW6vwUsOKQKBgQDWE9dSlFrhbx1I9jr2Y91fK0ZM5rjegrsNDBUWL0tLUrw6YwHzFj+I+o27OuNfgUkaQ2gkPyUqWiAcTIkT6nrLL0XPJc0azadiXT5K5Nw4HIQqU+ziLFjCTkiRIWVr4GdOUG1evaMu4mSfCZmUJNud2m6Ck9Gf0UI2wGpPmpz7/QKBgQDX8DDNPHkmeODjJyWzXz3OGNSHvzhElVDqPdIun3K+jnNTOzZaMzWSXB9aGKt53T9HhYjpRv9imJH2/IFrvfumYD7SQuZ5LgMx4HYEZn9p20g97k+Heia0XoT+tunIB5pXtnliHoEOxXnK58Sj0GUortv64ly7XeC50jjDhHrM+wKBgQDPXxDpkYQnc/cuQjcDjeFW2xiSTb0u7fw7u0SB5PZO1Ko49Mdirl6FVhANGhI+5YHmyv0Kf5CE4iDQyOLQRAcG45f//WIdYLGP+zroWaFpSVZNmlaRENw5/JMW4v7X7NylZAtOBu0X8X3/ANGgS8PhuUHrgz1ATviRCPryeZcwEQKBgGQszkb37fAWFaXrbEb5QQ/SXw4WfID8kAwK3+23FKEoLoIHLyDLLugWColednZTWF7SqQAnaqSPyO8+lr+n5A18Csi6NnczDFJgIf/KmQM/shTg8E4WMcxtKN+NdYjRVh2ozkjhg9eZbvXdbVDdhYBJFk4eIwzc8TrjNmglll5vAoGAS2ybZJ/Z9+8qT6RL3CnZ4LDy2ZEeLLdY0CprqAG6YMewcgLuVIZjwa+0Rwzlhlz2F5RntRYpboGkwY1AHh1K9TVJpcCsWIEdIQpDJ04sihUvYm3PjF7pxRZGsupwOqtgOSMBW3yVuBl7UKAxXzlf9gDBs/3x4lk4jj1AzJu5TA0=

## 一、公共

### 请求说明

- 统一采用https、get/post请求，加密形式：[RSA加密](https://developer.music.163.com/st/developer/document?docId=56fb9f543d6f4cc3b48a862ed408a075)
- 线上环境域名：openapi.music.163.com
- 无论是客户端还是服务端发起的请求，请用生成的私钥进行加密，并将对应的公钥上传至开放平台->应用管理 -> 进入应用详情页 -> 接口加密方式

### 访问方式

不同的接口会要求使用GET或POST方式请求，文档中如果没有特殊标识，默认是使用GET请求

### 权限控制

为规范接口调用、保障服务安全、实现精细化运营及商业化策略，在OpenAPI体系中有一套完整的权限控制机制

| 模块         | 核心功能       | 实现逻辑                                                     |
| :----------- | :------------- | :----------------------------------------------------------- |
| 接口鉴权     | 验证请求合法性 | 1. 签名校验：业务方需使用预置密钥，对请求参数和当前 Unix 时间戳生成 sign。服务端校验其正确性。<br>2. 时效性校验：校验 timestamp，拒绝过期请求（如 >5 分钟） |
| 访问频率限制 | 防盗刷         | 1. 限流对象：AppID中的各个接口为单位进行限流。2. 触发机制：当调用频率超过约定阈值50，触发限流，返回-444、-445、-446。 |
| 用户会员身份 | 内容差异化     | 身份识别：解析用户登录态，返回差异化数据：仅向会员返回可播放的音频链接，非会员返回试听片段或无链接）。具体字段见各接口文档。 |
| 默认登录策略 | 优化算法推荐   | 网易云将根据部分接口类型，强制要求登录策略。                 |

**公共参数**：

| 参数名      | 类型   | 必选               | 说明                                                         |
| :---------- | :----- | :----------------- | :----------------------------------------------------------- |
| appId       | String | 是                 | 云音乐分配给开发者的应用ID ，控制台上有                      |
| signType    | String | 是                 | 应用生成签名字符串所使用的签名算法类型，目前支持RSA_SHA256   |
| sign        | String | 是                 | 请求参数的签名串，签名生成方式详见[RSA加密](https://developer.music.163.com/st/developer/document?docId=45aac8d12ccb4a98b14e2ea34a1a9cdb) |
| timestamp   | Long   | 是                 | UNIX时间戳，毫秒级                                           |
| bizContent  | String | 是                 | 请求参数的集合，json格式化后**需要encode**，最大长度不限，除公共参数外所有业务请求参数都必须放在这个参数中传递，具体参照各Api文档 |
| accessToken | String | 否（按接口要求传） | 登录令牌 ，匿名和二维码登录接口不需要，其他接口必传。匿名登录时，每台设备需生成唯一的accessToken |
| device      | String | 是                 | 设备信息，json格式化后**需要encode**                         |

- accessToken至少要保留512个字符空间，且支持base64 字符集(数字、大小写字母、+、/、=)

  **device设备信息**

| 参数名     | 类型   | 必选 | 说明                                                         |
| :--------- | :----- | :--- | :----------------------------------------------------------- |
| channel    | String | 是   | 厂商标识，**由云音乐分配，需线下联系云音乐同事确认**         |
| deviceId   | String | 是   | 设备唯一Id（每台设备需保持唯一，可传sn、mac、IMEI、vin、iccid等值） |
| deviceType | String | 是   | 设备类型，**需线下联系云音乐产品确认**                       |
| appVer     | String | 是   | 客户端版本号（自研的云音乐版本号）                           |
| os         | String | 是   | 操作系统类型，**由云音乐分配，需线下联系云音乐同事确认**     |
| osVer      | String | 是   | 操作系统版本（ 车机系统，如：8.1.0）                         |
| brand      | String | 是   | 品牌，**需线下联系云音乐同事确认**                           |
| model      | String | 是   | 设备型号（车型、产品型号）                                   |
| clientIp   | String | 是   | 终端IP，设备调用接口时的IP地址                               |
| netStatus  | String | 是   | 网络状态，wifi/2g/3g/4g/5g                                   |
| flowFlag   | String | 否   | 是否初始化，默认：init，该字段决定本次请求是否被计算成日活   |

- deviceId：不超过64个字符，只能包含数字、字母(区分大小写)，不允许传入=、；、空格、+、|
- appVer：必须是x.x.x，三段数字，“.”分隔，每段不超过四位，且总长度应该小于15个字符（会影响播放记录同步）

> 最佳实践：{"netStatus":"4g","flowFlag":"init","channel":"netease","deviceId":"bnVsbAkwMjowMDowMDowMDowMDowMAk5NTQ5NzA3YTg1NmE1MDY2CW51bGw=","deviceType":"andrcar","appVer":"6.0.0","os":"andrcar","osVer":"14","brand":"netease","model":"GDI-W09","clientIp":"127.0.0.1"}

**公共出参**

返回参数均为JSON格式：

| 参数名  | 类型   | 必选 | 说明     |
| :------ | :----- | :--- | :------- |
| code    | String | 是   | 错误码   |
| message | String | 是   | 错误信息 |
| data    | Object | 是   | 数据记录 |

如若是列表数据则是在data下：

| 参数名      | 类型 | 必选 | 说明     |
| :---------- | :--- | :--- | :------- |
| recordCount | Int  | 是   | 总数     |
| records     | List | 是   | 列表数据 |

## 二、用户登录API

### 匿名登录

/openapi/music/basic/oauth2/login/anonymous

```
获取设备的匿名token
游客模式：不需要用户完成云音乐登录即可使用部分功能，如获取内容、播放等。
```

**注意：为保证匿名情况下数据统计准确性，只要deviceid唯一，该接口会自动为每台设备生成唯一的匿名token（永不过期），token在云音乐内部会对应一个匿名的uid**

> 请求接口时需要使用设备唯一的token进行，即实现游客模式

请求方式：

- GET/POST

公共参数：[IOT公共参数](https://developer.music.163.com/st/developer/document?docId=0f7801d7d6d24180b8fc9058d1ffe593)

业务参数（bizContent）：

| 参数名   | 必选 | 类型   | 说明              |
| :------- | :--- | :----- | :---------------- |
| clientId | 是   | string | 控制台上的的appId |

- 最佳实践：

> {"clientId":"a3010200000000008fded78f47c1db11"}

请求示例：

```
http://openapi.music.163.com/openapi/music/basic/oauth2/login/anonymous?appId=a301020000000000746f96a196e52e07&signType=RSA_SHA256&timestamp=1688525994455&device=%7B%22deviceType%22:%22andrcar%22,%22os%22:%22andrcar%22,%22appVer%22:%220.1%22,%22channel%22:%22didi%22,%22model%22:%22kys%22,%22deviceId%22:%22357%22,%22brand%22:%22didi%22,%22osVer%22:%228.1.0%22,%22clientIp%22:%22192.168.0.1%22%7D&bizContent=%7B%22clientId%22:%22a301020000000000746f96a196e52e07%22%7D&sign=B6K8C6smhkTrsRscJpixm%2BNg7JHmdykx4eUpZ%2FA1uZo37Uw9JNLkMz1sX96N1FZGG%2BUCuSDDBjqcNWE2CUNAMkARQ0VCv53MKa%2BnmOuHit%2BkZJyDU%2FbAT98OZt8zStgp48txOeo8FMo2S%2FJWUovbBsgr%2FDDXBDg97mNL9tMlJnfUEiWDAMWKzGT%2F1ZWJDrvPojMKayua%2BxR%2FFvUcXtGl%2FHXsapPvLcYsnp5VbhTn3n815%2Fgg2qQRfPhMfm55bZ2NeLUTJP4hlWlDOesdcsCvDs4wgyq1GVaqrUnBsiu%2BazSj%2BV9CTtNJaMzd4uZkgJskbXsyQN9lw0PMTYf0DWTlJg%3D%3D
```

返回参数说明

| 参数名       | 类型   | 说明                         |
| :----------- | :----- | :--------------------------- |
| accessToken  | String | 下发的token（永不过期）      |
| refreshToken | String | 下发的refreshToken（不用管） |
| expireTime   | String | 有效期（不用管）             |

- accessToken至少要保留512个字符空间，支持base64 字符集(数字、大小写字母、+、/、=)
- 请缓存在客户端，和deviceid强绑定

返回示例

```
{
  "code": 200,
  "data": {
    "accessToken": "p75a62ce615c0166e3ef37e496507165da42c65bf6c006563j",
    "refreshToken": "m052d7f63b53d9189dfa0a653463b5d4934496cc0950f63f5x",
    "expireTime": 604800,
    "scopes": null
  },
  "message": ""
}
```

### 获取登录二维码

/openapi/music/basic/user/oauth2/qrcodekey/get/v2

```
实时展示二维码，使用云音乐app进行登录（或第三方app扫码）
```

请求方式：GET/POST

公共参数：IOT公共参数

业务参数（bizContent）：

| 参数名     | 必选 | 类型   | 说明                               |
| :--------- | :--- | :----- | :--------------------------------- |
| type       | 是   | int    | 设备类型, 固定传入type = 2         |
| expiredKey | 是   | string | 二维码过期时间（单位s，固定传300） |

- 最佳实践：

> {"type":2,"expiredKey":"300"}

请求事例：

```
http://openapi.music.163.com/openapi/music/basic/user/oauth2/qrcodekey/get/v2?bizContent=%7B%22type%22%3A2%2C%22expiredKey%22%3A%22604800%22%7D&appId=a301010000000000aadb4e5a28b45a67&signType=RSA_SHA256&accessToken=9ffc6030fb9b8d186a33d45d32779638907ef86e8d889918bd&appSecret=de6882f913d59560c9f37345f4cb0053&device=%7B%22deviceType%22%3A%22andrwear%22%2C%22os%22%3A%22otos%22%2C%22appVer%22%3A%220.1%22%2C%22channel%22%3A%22hm%22%2C%22model%22%3A%22kys%22%2C%22deviceId%22%3A%22357%22%2C%22brand%22%3A%22hm%22%2C%22osVer%22%3A%228.1.0%22%7D&timestamp=1609751129255
```

返回参数说明

| 参数名    | 类型   | 说明          |
| :-------- | :----- | :------------ |
| qrCodeUrl | String | 登录二维码url |
| uniKey    | String | 二维码key     |

- 有效期：5分钟，后续可间隔2~3s轮询一次
- qrCodeUrl需预留8~512个字符，短链/长链都有概率返回

返回示例

正常情况

```
{
  "code": 200,
  "subCode": null,
  "message": null,
  "data": {
    "qrCodeUrl": "https://163cn.tv/ZJPF4sQ",
    "uniKey": "d74de297-ea5d-4e3b-94bc-0c2e6839814d"
  }
}
{
    "code": 200,
    "subCode": null,
    "message": null,
    "data": {
        "qrCodeUrl": "https://163cn.tv/L5cVGU?uniKey=969fe941-6c5f-4fce-8e65-ed4d4bd07d2e",
        "uniKey": "4aed7939-5741-4569-94b0-37af46846415"
    }
}
```

异常情况

```
{
  "code": 500,
  "message": "获取登录二维码失败，请重试",
  "debugInfo": null,
  "data": null,
  "failData": null
}
```

### 轮询二维码状态

/openapi/music/basic/oauth2/device/login/qrcode/get

```
1、有效期5min，只能扫一次
2、要用一个匿名token去轮询
3、accessToken、refreshToken至少要保留512个字符空间，且支持base64 字符集(数字、大小写字母、+、/、=)
```

请求方式：GET/POST

公共参数：IOT公共参数

业务参数（bizContent）：

| 参数名   | 必选 | 类型   | 说明           |
| :------- | :--- | :----- | :------------- |
| key      | 是   | String | 二维码的unikey |
| clientId | 是   | String | 对应appId      |

- 最佳实践：

> {"key":"d74de297-ea5d-4e3b-94bc-0c2e6839814d","clientId":"a3010200000000008fded78f47c1db11"}

请求示例：

```
http://openapi.music.163.com/openapi/music/basic/oauth2/device/login/qrcode/get?bizContent%3d%7b%22key%22%3a%22123%22%2c%22clientId%22%3a%22appId%22%7d%26appId%3da301010000000000aadb4e5a28b45a67%26signType%3dRSA_SHA256%26accessToken%3d9ffc6030fb9b8d186a33d45d32779638907ef86e8d889918bd%26appSecret%3dde6882f913d59560c9f37345f4cb0053%26device%3d%7b%22deviceType%22%3a%22andrwear%22%2c%22os%22%3a%22otos%22%2c%22appVer%22%3a%220.1%22%2c%22channel%22%3a%22hm%22%2c%22model%22%3a%22kys%22%2c%22deviceId%22%3a%22357%22%2c%22brand%22%3a%22hm%22%2c%22osVer%22%3a%228.1.0%22%7d%26timestamp%3d1609751129255
```

返回参数说明

| 参数名      | 类型        | 说明                                                         |
| :---------- | :---------- | :----------------------------------------------------------- |
| accessToken | AccessToken | token相关数据                                                |
| status      | Int         | 二维码状态(800:不存在或过期, 801:等待扫码, 802:授权中, 803:授权登录成功, 804:未知错误) |
| msg         | Int         | 二维码状态说明                                               |

**AccessToken数据**

| 参数名       | 类型   | 说明                    |
| :----------- | :----- | :---------------------- |
| accessToken  | String | 下发的token             |
| refreshToken | String | 用于刷新的refresh token |
| expireTime   | Long   | token过期时间（秒）     |

**备注**

> accessToken默认过期时间是7天， refreshToken默认过期时间是20天

- 可以在到期前预判刷新，或者过期后提示刷新

返回示例

等待扫码

```
{
    "code":200,
    "data":{
        "accessToken":{
            "accessToken":"null",
            "refreshToken":"null",
            "expireTime":null,
            "scopes":null
        },
        "status":801,
        "msg":"等待扫码"
    },
    "message":""
}
```

授权中

```
{
    "code":200,
    "data":{
        "accessToken":{
            "accessToken":"null",
            "refreshToken":"null",
            "expireTime":null,
            "scopes":null
        },
        "status":802,
        "msg":"授权中"
    },
    "message":""
}
```

扫码成功

```
{
    "code":200,
    "data":{
        "accessToken":{
            "accessToken":"l0c2f2825b121dc0a62c695c2f892543b7e53d075f4ee780bv",
            "refreshToken":"lb1fc7343fc28398f40fd80c47b21b14b90a81571b22835a5r",
            "expireTime":604800,
            "scopes":null
        },
        "status":803,
        "msg":"扫码成功"
    },
    "message":""
}
```

已扫过码

```
{
    "code":200,
    "data":{
        "accessToken":{
            "accessToken":"null",
            "refreshToken":"null",
            "expireTime":null,
            "scopes":null
        },
        "status":800,
        "msg":"二维码不存在或过期，请刷新"
    },
    "message":""
}
```

如果使用实名token轮询

```
{
    "code":400,
    "message":"device has login success",
    "debugInfo":null,
    "data":null,
    "failData":null
}
```

### 获取用户基本信息

```
车端、手表等iot场景：
   1、优先判断15，如果有15则显示黑胶SVIP有效期至：** ** **  ，打svip标和等级
   2、如果有6，显示黑胶会员有效期至：** ** **，打vip标和等级
   3、如果只有13等单端，则显示单端会员有效期至：** ** **，不打标，只展示信息
```

/openapi/music/basic/user/profile/get/v2

请求方式：GET/POST

公共参数：IOT公共参数

业务参数（bizContent）：无

请求示例：

```
http://openapi.music.163.com/openapi/music/basic/user/profile/get/v2?bizContent%3d%7b%7d%26appId%3da301010000000000aadb4e5a28b45a67%26signType%3dRSA_SHA256%26accessToken%3d9ffc6030fb9b8d186a33d45d32779638907ef86e8d889918bd%26appSecret%3dde6882f913d59560c9f37345f4cb0053%26device%3d%7b%22deviceType%22%3a%22andrwear%22%2c%22os%22%3a%22otos%22%2c%22appVer%22%3a%220.1%22%2c%22channel%22%3a%22hm%22%2c%22model%22%3a%22kys%22%2c%22deviceId%22%3a%22357%22%2c%22brand%22%3a%22hm%22%2c%22osVer%22%3a%228.1.0%22%7d%26timestamp%3d1609751129255
```

返回参数说明

| 参数名        | 类型                       | 说明                                |
| :------------ | :------------------------- | :---------------------------------- |
| id            | String                     | 用户Id                              |
| nickname      | String                     | 用户昵称                            |
| avatarUrl     | String                     | 头像                                |
| gender        | String                     | 性别, 未知： 0; 男：1; 女：2;       |
| signature     | String                     | 签名                                |
| redVipLevel   | int                        | 黑胶会员等级                        |
| vipDetail     | List<VipOpenDetailDto>     | 当前生效的vip类型                   |
| fullVipDetail | List<FullVipOpenDetailDto> | 所有vip类型（包含已过期的会员类型） |

**VipOpenDetailDto、FullVipOpenDetailDto**

| type值 | 说明                                         |
| :----- | :------------------------------------------- |
| 1      | 音乐包会员/畅听会员（不用管，iot场景用不了） |
| 6      | 黑胶VIP会员                                  |
| 15     | 黑胶SVIP会员                                 |
| 13     | 车载端会员                                   |
| 16     | 手表端会员                                   |
| 17     | TV端会员                                     |
| 18     | 音箱端会员                                   |

- svip=车载端会员+音箱端会员+tv端会员+手表端会员+黑胶会员+大部分数字专辑
- 目前各个端会员都是云音乐运营做活动时赠送获取，不可购买

返回示例

- 正常用户

```
{
   "code": 200,
   "subCode": null,
   "message": null,
   "data": {
   	"id": "ED048AA6F4BA798A2874090498E38416",
   	"nickname": "热心市民_Potter",
   	"avatarUrl": "http://p1.music.126.net/hbauXe5LeuC5Ylwl5SZTSA==/109951165791651162.jpg",
   	"gender": 1,
   	"signature": "我爱夏天~",
   	"vipDetail": [{
   		"type": 1,
   		"expireTime": 1806681599000
   	}, {
   		"type": 6,
   		"expireTime": 1806681599000
   	}],
   	"fullVipDetail": [{
   		"type": 1,
   		"expireTime": 1806681599000
   	}, {
   		"type": 6,
   		"expireTime": 1806681599000
   	}, {
   		"type": 16,
   		"expireTime": 1769097599000
   	}, {
   		"type": 17,
   		"expireTime": 1711900799000
   	}, {
   		"type": 18,
   		"expireTime": 1711900799000
   	}, {
   		"type": 13,
   		"expireTime": 1760889599000
   	}],
   	"redVipLevel": 6
   }
}
```

- 匿名用户

```
 {
  "code": 200,
  "subCode": null,
  "message": null,
  "data": null
}
  
```

- token过期

```
  {
  "msg": "accessToken过期，请重新授权登录",
  "code": 1406,
  "message": "accessToken过期，请重新授权登录"
}
```

### 回调code换取accessToken

/openapi/music/basic/user/oauth2/token/get/v2

```
用于接入H5/唤端授权登录后，拿到的临时code，来换取用户accessToken
最好服务端调用
```

请求方式：GET/POST

公共参数：IOT公共参数

业务参数（bizContent）：

| 参数名    | 必选 | 类型   | 说明                     |
| :-------- | :--- | :----- | :----------------------- |
| grantCode | 是   | string | 登录code，就是回调的code |

- 回调的code只有10分钟有效期
- 最佳实践：

> {"grantCode":"xxxx"}

请求示例：

```
http://openapi.music.163.com/openapi/music/basic/user/oauth2/token/get/v2?bizContent={"grantCode":"123"}&appId=a301010000000000aadb4e5a28b45a67&signType=RSA_SHA256&appSecret=de6882f913d59560c9f37345f4cb0053&device={"deviceType":"andrwear","os":"otos","appVer":"0.1","channel":"hm","model":"kys","deviceId":"357","brand":"hm","osVer":"8.1.0"}&timestamp=1609751129255
```

返回参数说明

| 参数名       | 类型   | 说明                                                         |
| :----------- | :----- | :----------------------------------------------------------- |
| accessToken  | String | 用户token                                                    |
| refreshToken | String | 刷新token                                                    |
| openId       | String | 对于同一个接入方客户端来讲, 同一用户返回的openId是一致的（已失效） |
| unionId      | String | 对于同一个接入方来讲, 同一用户返回的unionId是一致的（已失效） |
| expireIn     | String | 有效期（秒）                                                 |

- accessToken、refreshToken至少要保留512个字符空间，且支持base64 字符集(数字、大小写字母、+、/、=)

返回示例

正常情况

```
{
    "code":200,
    "data":{
        "accessToken":"l0c2f2825b121dc0a62c695c2f892543b7e53d075f4ee780bv",
        "refreshToken":"lb1fc7343fc28398f40fd80c47b21b14b90a81571b22835a5r",
        "openId":"123",
        "unionId":"123",
        "expireIn":604800
    }
}
```

grantcode失效等异常情况

```
{
  "code": 400,
  "message": "获取accessToken失败，请确认grantCode是否有效",
  "debugInfo": "获取accessToken失败，请确认grantCode是否有效",
  "data": null,
  "failData": null
}
```

### 通过RefreshToken来刷新AccessToken

/openapi/music/basic/user/oauth2/token/refresh/v2

```
给用户accessToken续期，AT默认7天，RT默认20天，需要调用该接口续期
有特殊需要可延长
```

- 最好服务端调用
- 刷新逻辑：7天内可用token，7-20天可用refresh token刷新，20天后不活跃可引导用户重新登录
- 注意：任意接口提示token过期，则先用refresh token去刷新，如果还是提示token过期，则引导重登 ![图片](https://gitee.com/island1314/img/raw/master/img/109951172631291349)

请求方式：GET/POST

公共参数：IOT公共参数

业务参数（bizContent）：

| 参数名       | 必选 | 类型   | 说明                    |
| :----------- | :--- | :----- | :---------------------- |
| clientId     | 是   | String | 控制台上的appId         |
| clientSecret | 是   | String | 控制台上的appSecret     |
| refreshToken | 是   | String | token对应的refreshToken |

- 最佳实践：

> {"clientId":"xxx","clientSecret":"xxx","refreshToken":"xxx"}

请求事例：

```
https://openapi.music.163.com/openapi/music/basic/user/oauth2/token/refresh/v2?accessToken=s9bea2debceadb9d6e4eb4a1c85529cc8fb7c4e3e91863147b&appId=a3010200000000008fded78f47c1db11&bizContent={"clientId":"a3010200000000008fded78f47c1db11","clientSecret":"deb69f5d1f196616166fc7d43dc56fe3","refreshToken":"h6c4bcecfd9d0502a39b225bb064d5a43b3cdf0535d09b9ect"}&device={"deviceType":"openapi","os":"openapi","appVer":"0.1","channel":"iotapitest","model":"one","deviceId":"one","brand":"iotapitest","osVer":"8.1.0","clientIp":"192.168.0.1"}&signType=RSA_SHA256&timestamp=1754549049839&sign=z6YsmbjkwOT8alFPJA3v/2HJAP4Nxi4IeDE+vm+aLJh9v2wpTGtvRagDuYCpF0qwx9a2WysaILWbzFSe5Nq7ZPD3IbWpQdwNnaTsC3l9PnpPYvQjVgGyyhUByGnimjZ2H4mD05GWte5vJ9XfqrV+PE9cu/eX6zGRMwQuGe3FbDlgDe8xPxPThmqLS5lMIcnHlWQLRWGG47ukXiqmeuvby9gyvOLlXfgyePnKYSDnCbpzryXzEz2cVOZLsQTrL+xxjvxs6BqG17Cvwvj7M3xN+awXVmA8aH/I6j+KTaHeoZsG7mt30X1mBYX+JXRqbeXlcqaW37Qw8YZTQuQClEpkMg==
```

返回参数说明

| 参数名       | 类型   | 说明                    |
| :----------- | :----- | :---------------------- |
| accessToken  | String | 下发的token             |
| refreshToken | String | 用于刷新的refresh token |
| expiresTime  | Long   | token过期时间（秒）     |

- AT和RT会同时刷新续期
- accessToken、refreshToken至少要保留512个字符空间，且支持base64 字符集(数字、大小写字母、+、/、=)

token异常时，任意接口都会提示以下情况：

| code | 说明                                                         |
| :--- | :----------------------------------------------------------- |
| 1406 | accessToken过期，或者refresh Token过期                       |
| 1407 | 对应账号不存在或者账号被封禁，grantcode(授权码错误或者已过期) |
| 1408 | accesstoken 无效                                             |

返回示例

```
{
    "code":200,
    "data":{
        "accessToken":"l0c2f2825b121dc0a62c695c2f892543b7e53d075f4ee780bv",
        "refreshToken":"lb1fc7343fc28398f40fd80c47b21b14b90a81571b22835a5r",
        "expiresTime":604800
    }
}
```

- appid混用

> 该接口会校验refresh token来源appid，需保持和传入的clientid一致

```
{
  "code": 400,
  "message": "parameter error",
  "debugInfo": null,
  "data": null,
  "failData": null
}
```

- 匿名token去刷新，会提示1406

```
{
    "code": 1406,
    "message": "accessToken过期，请重新授权登录",
    "debug": null,
    "data": null,
    "failData": null,
}
```

FAQ

1、token快速失效

```
适用场景：快速测试用户token和refresh token失效
路径：云音乐移动端-设置-账号与安全-授权管理-找到目标应用-点解除授权，大概几分钟后，token就失效了
```



## 三、推荐-歌曲类API

### 获取相似歌曲（新）

/openapi/music/song/simulation/get

```
需申请接口组：开放平台专区能力
```

请求方式：GET/POST

公共参数：IOT公共参数

业务参数（bizContent）：

| 参数名 | 必选 | 类型   | 说明                          |
| :----- | :--- | :----- | :---------------------------- |
| songId | 是   | String | 歌曲id                        |
| limit  | 否   | Int    | 数量，非必传 默认1,不要超过30 |

请求示例：

```
http://openapi.music.163.com/openapi/music/song/simulation/get?appId=a301030000000000cd68e19ab49ac514&appSecret=de76ee6e52feeef3c392234128493bb1&signType=RSA_SHA256&timestamp=1648022382041&bizContent=%7B%22songId%22%3A%22DBB38F21DAC3F7C89BD2E2EC77EFC085%22%7D&device=%7B%22deviceType%22%3A%22andrwear%22%2C%22os%22%3A%22otos%22%2C%22appVer%22%3A%220.1%22%2C%22channel%22%3A%22hm%22%2C%22model%22%3A%22kys%22%2C%22deviceId%22%3A%22321%22%2C%22brand%22%3A%22hm%22%2C%22osVer%22%3A%228.1.0%22%7D
```

返回参数说明

- Records参数（列表）

| 参数名           | 类型         | 说明                                |
| :--------------- | :----------- | :---------------------------------- |
| id               | String       | 歌曲id                              |
| name             | String       | 歌曲名称                            |
| duration         | long         | 歌曲时长                            |
| albumName        | String       | 专辑名                              |
| albumId          | String       | 专辑Id                              |
| albumArtistId    | String       | 专辑艺人Id                          |
| albumArtistName  | String       | 专辑艺人名                          |
| artistId         | String       | 艺人Id                              |
| artistName       | String       | 艺人名                              |
| coverImgUrl      | String       | 封面Url                             |
| mvId             | String       | mvId                                |
| playUrl          | String       | 播放url                             |
| playFlag         | Boolean      | 是否可以播放（true，false）         |
| downloadFlag     | Boolean      | 是否可以下载歌曲（true，false）     |
| payPlayFlag      | Boolean      | 是否需要付费才能播放（true、false） |
| payDownloadFlag  | Boolean      | 是否需要付费才能下载（true、false） |
| vipFlag          | boolean      | 需要VIP才能播放和下载               |
| vipPlayFlag      | boolean      | 需要VIP才能播放                     |
| freeTrailFlag    | boolean      | 是否支持试听                        |
| freeTrail        | FreeTrail    | 试听起止时间，单位：s               |
| liked            | boolean      | 是否喜欢                            |
| songMaxBr        | int          | 歌曲原本的最大码率（已失效）        |
| userMaxBr        | int          | 用户能播放的最大码率（已失效）      |
| maxBrLevel       | String       | 歌曲拥有最大码率对应的level         |
| plLevel          | String       | 用户可播放歌曲最大码率对应的level   |
| dlLevel          | String       | 用户可下载歌曲最大码率对应的level   |
| level            | String       | 当前返回的歌曲码率对应的level       |
| songSize         | int          | 歌曲的大小                          |
| songMd5          | String       | 歌曲的MD5                           |
| songTag          | List<String> | 歌曲的曲风标签                      |
| songFee          | int          | 歌曲付费类型                        |
| br               | int          | 返回的歌曲码率                      |
| audioFlag        | int          | 是否有杜比：1                       |
| effects          | String       | 音效信息（目前仅杜比才有）          |
| privateCloudSong | boolean      | 是否云盘歌曲                        |
| visible          | Boolean      | 是否有版权（true，false）           |
| **Artist**       |              |                                     |

| 参数名 | 类型   | 说明     |
| :----- | :----- | :------- |
| id     | String | 艺人Id   |
| name   | String | 艺人名称 |

**Album**

| 参数名 | 类型   | 说明     |
| :----- | :----- | :------- |
| id     | String | 专辑Id   |
| name   | String | 专辑名称 |

返回示例

```
{
    "code": 200,
    "subCode": null,
    "message": null,
    "data": [
        {
            "id": "EBFC316AFF3A2BC5611B3038B986560E",
            "name": "一荤一素",
            "duration": 281346,
            "artists": [
                {
                    "id": "C7BAD226165098602FEF6904CFC25C03",
                    "name": "毛不易"
                }
            ],
            "album": {
                "id": "EC0A96AA28741DDF8CBE517CDD978263",
                "name": "平凡的一天"
            },
            "playFlag": true,
            "downloadFlag": false,
            "payPlayFlag": false,
            "payDownloadFlag": true,
            "vipFlag": false,
            "liked": false,
            "coverImgUrl": "http://p1.music.126.net/vmCcDvD1H04e9gm97xsCqg==/109951163350929740.jpg",
            "vipPlayFlag": false,
            "songMaxBr": 999000,
            "songTag": null,
            "visible": true
        },
        {
            "id": "A8BFF81099439A9444FD0B0D91FE0973",
            "name": "这世界那么多人",
            "duration": 285884,
            "artists": [
                {
                    "id": "09429A8601AA370E1679D10F723A3B53",
                    "name": "莫文蔚"
                }
            ],
            "album": {
                "id": "B1B1C85BCA91ADD2AD03211B2DB53F05",
                "name": "这世界那么多人"
            },
            "playFlag": true,
            "downloadFlag": false,
            "payPlayFlag": false,
            "payDownloadFlag": true,
            "vipFlag": false,
            "liked": false,
            "coverImgUrl": "http://p1.music.126.net/LOTxqRjFm03VJEOHJbUqMw==/109951165944804127.jpg",
            "vipPlayFlag": false,
            "songMaxBr": 320000,
            "songTag": null,
            "visible": true
        }
    ]
}
```



### 心动模式

/openapi/music/basic/song/play/intelligence/get

```
1.会根据您红心的所有歌曲和正在播放的单曲数据，更精准地为你推荐相似风格的其他歌曲
2.仅支持红心歌单使用
3.心动模式重点关注开启时正在播放的那首单曲，比如此刻你在听摇滚，算法将优先推荐摇滚歌曲
4.入口：日推卡片-心动模式，红心歌单-播放器入口
```

请求方式：GET/POST

公共参数：IOT公共参数

业务参数（bizContent）：

| 参数名     | 必选 | 类型   | 说明                                                         |
| :--------- | :--- | :----- | :----------------------------------------------------------- |
| playlistId | 是   | String | 红心歌单id                                                   |
| songId     | 是   | String | 当前正在播放歌曲（也是fromPlayOne场景下，进行单曲推荐的歌曲） |
| type       | 否   | String | fromPlayAll(播放全部的推荐) 或者 fromPlayOne（单曲推荐模式），默认fromPlayAll |
| count      | 否   | Int    | 数量，默认20，最多150首，播完了也只能在150首内循环           |

- 心动模式下，需要在播放列表中给推荐歌单打“荐”标，liked = false
- 数据回传，记得携带alg
- 心动模式的前提条件（包含匿名用户）： 1：有红心歌单 2：红心歌单有红心歌曲

请求示例：

```
http://openapi.music.163.com//openapi/music/basic/song/play/intelligence/get?appId=a301020000000000746f96a196e52e07&device={"deviceType":"openapi","os":"openapi","appVer":"0.1","channel":"iotapitest","model":"kys","deviceId":"357","brand":"iotapitest","osVer":"8.1.0","clientIp":"192.168.0.1"}&accessToken=762fd61e274ea64cba6d4b03f13d67fc8c6a7a5a03023s&timestamp=1741665549729&playlistId=3C80FFB1BB4D095FE15D8934D04B9CEB&songId=&type=fromPlayAll&startMusicId=65954BD80337D5392894D75053DAA260&count=2
```

返回参数说明

| 参数名           | 类型         | 说明                                |
| :--------------- | :----------- | :---------------------------------- |
| id               | String       | 歌曲id                              |
| name             | String       | 歌曲名称                            |
| duration         | long         | 歌曲时长                            |
| albumName        | String       | 专辑名                              |
| albumId          | String       | 专辑Id                              |
| albumArtistId    | String       | 专辑艺人Id                          |
| albumArtistName  | String       | 专辑艺人名                          |
| artistId         | String       | 艺人Id                              |
| artistName       | String       | 艺人名                              |
| coverImgUrl      | String       | 封面Url                             |
| mvId             | String       | mvId                                |
| playUrl          | String       | 播放url                             |
| playFlag         | Boolean      | 是否可以播放（true，false）         |
| downloadFlag     | Boolean      | 是否可以下载歌曲（true，false）     |
| payPlayFlag      | Boolean      | 是否需要付费才能播放（true、false） |
| payDownloadFlag  | Boolean      | 是否需要付费才能下载（true、false） |
| vipFlag          | boolean      | 需要VIP才能播放和下载               |
| vipPlayFlag      | boolean      | 需要VIP才能播放                     |
| freeTrailFlag    | boolean      | 是否支持试听                        |
| freeTrail        | FreeTrail    | 试听起止时间，单位：s               |
| liked            | boolean      | 是否喜欢                            |
| songMaxBr        | int          | 歌曲原本的最大码率（已失效）        |
| userMaxBr        | int          | 用户能播放的最大码率（已失效）      |
| maxBrLevel       | String       | 歌曲拥有最大码率对应的level         |
| plLevel          | String       | 用户可播放歌曲最大码率对应的level   |
| dlLevel          | String       | 用户可下载歌曲最大码率对应的level   |
| level            | String       | 当前返回的歌曲码率对应的level       |
| songSize         | int          | 歌曲的大小                          |
| songMd5          | String       | 歌曲的MD5                           |
| songTag          | List<String> | 歌曲的曲风标签                      |
| artists          | List<Artist> | 艺人列表                            |
| fullArtists      | List<Artist> | 完整艺人列表（包含已下线艺人）      |
| songFee          | int          | 歌曲付费类型                        |
| br               | int          | 返回的歌曲码率                      |
| audioFlag        | int          | 是否有杜比：1                       |
| effects          | String       | 音效信息（目前仅杜比才有）          |
| privateCloudSong | boolean      | 是否云盘歌曲                        |
| qualities        | List<String> | 支持的音质列表                      |
| language         | String       | 语种                                |
| visible          | Boolean      | 是否有版权（true，false）           |

**FreeTrail**

| 参数名 | 类型 | 说明         |
| :----- | :--- | :----------- |
| start  | Int  | 试听开始时间 |
| end    | Int  | 试听结束时间 |

**Qualities**

| 参数名        | 类型   | 说明       |
| :------------ | :----- | :--------- |
| dolbyMusic    | String | 杜比       |
| skMusic       | String | 沉浸环绕声 |
| jyMasterMusic | String | 超清母带   |
| jyEffectMusic | String | 高清臻音   |
| hrMusic       | String | hi-res     |
| sqMusic       | String | 无损       |
| hmusic        | String | 极高       |
| mmusic        | String | 较高       |
| lmusic        | String | 标准       |

**Artist**

| 参数名 | 类型   | 说明     |
| :----- | :----- | :------- |
| id     | String | 艺人Id   |
| name   | String | 艺人名称 |

**maxBrLevel、plLevel、dlLevel、level**

| 值       | 音质          | 比特率 |
| :------- | :------------ | :----- |
| dobly    | 杜比          | 无     |
| hires    | hires         | 1999   |
| lossless | 无损          | 999    |
| exhigh   | 极高          | 320    |
| higher   | 较高          | 192    |
| standard | 标准          | 128    |
| none     | 不能播放/下载 | 0      |

**songFee**

| 值   | 说明         | 详细描述                                                     |
| :--- | :----------- | :----------------------------------------------------------- |
| 0    | 免费         | 免费歌曲                                                     |
| 1    | 会员         | 普通用户无法免费收听下载；会员可收听和下载所有音质           |
| 4    | 数字专辑     | 所有用户只能在商城购买数字专辑后，才能收听下载               |
| 8    | 128K         | 普通用户可免费收听128k音质（大部分歌曲已支持320k），但不能下载；会员可收听和下载所有音质 |
| 16   | 只能付费下载 | 普通用户只能付费下载后使用，不提供在线收听；会员只能下载后使用，不能在线收听 |
| 32   | 只能付费播放 | 普通用户只能付费后收听，不能下载；会员可以直接收听，但不能下载 |

返回示例

```
{
  "code": 200,
  "subCode": null,
  "message": null,
  "data": [
    {
      "id": "553CCB15018D231F9BE9F622E24D8D6B",
      "name": "张三的歌",
      "duration": 288227,
      "artists": [
        {
          "id": "08B9A4DAE07B5431150571EF556CF890",
          "name": "蔡琴"
        }
      ],
      "fullArtists": [
        {
          "id": "08B9A4DAE07B5431150571EF556CF890",
          "name": "蔡琴"
        }
      ],
      "album": {
        "id": "9F6912E2AC81D28A826A4CBDB6AA31BD",
        "name": "遇见"
      },
      "playFlag": true,
      "downloadFlag": true,
      "payPlayFlag": false,
      "payDownloadFlag": false,
      "vipFlag": true,
      "liked": true,
      "coverImgUrl": "http://p1.music.126.net/K0oKgStgUfWJbNg284mECQ==/109951169302936812.jpg",
      "vipPlayFlag": true,
      "accompanyFlag": null,
      "songMaxBr": 999000,
      "userMaxBr": 999000,
      "maxBrLevel": "lossless",
      "plLevel": "lossless",
      "dlLevel": "lossless",
      "songTag": [
        "流行",
        "民谣",
        "华语流行"
      ],
      "alg": "Alg_AI_all_0_redheart",
      "privateCloudSong": false,
      "freeTrailFlag": true,
      "songFtFlag": false,
      "freeTrialPrivilege": {
        "cannotListenReason": null,
        "resConsumable": false,
        "userConsumable": false
      },
      "songFee": 1,
      "playMaxbr": 999000,
      "qualities": null,
      "emotionTag": null,
      "vocalFlag": null,
      "payed": null,
      "visible": true
    },
    {
      "id": "1F8035FE862EBD4E131417A19B46528E",
      "name": "漠河舞厅·2022",
      "duration": 304195,
      "artists": [
        {
          "id": "FD38D027094D86F6CD71895C27BF48EC",
          "name": "柳爽"
        }
      ],
      "fullArtists": [
        {
          "id": "FD38D027094D86F6CD71895C27BF48EC",
          "name": "柳爽"
        }
      ],
      "album": {
        "id": "44916B71662C255059D6B68BE73DFDB4",
        "name": "漠河舞厅·2022"
      },
      "playFlag": true,
      "downloadFlag": true,
      "payPlayFlag": false,
      "payDownloadFlag": false,
      "vipFlag": false,
      "liked": true,
      "coverImgUrl": "http://p1.music.126.net/m8BMzRWR53lMu2uaMYV2mA==/109951166609630672.jpg",
      "vipPlayFlag": false,
      "accompanyFlag": null,
      "songMaxBr": 999000,
      "userMaxBr": 999000,
      "maxBrLevel": "hires",
      "plLevel": "hires",
      "dlLevel": "hires",
      "songTag": [
        "流行",
        "华语流行"
      ],
      "alg": "Alg_AI_all_0_redheartCommon",
      "privateCloudSong": false,
      "freeTrailFlag": false,
      "songFtFlag": false,
      "freeTrialPrivilege": {
        "cannotListenReason": null,
        "resConsumable": false,
        "userConsumable": false
      },
      "songFee": 8,
      "playMaxbr": 999000,
      "qualities": null,
      "emotionTag": null,
      "vocalFlag": null,
      "payed": null,
      "visible": true
    }
  ]
}
```

### 获取场景音乐标签下的歌曲

/openapi/music/basic/scene/radio/get

请求方式：GET/POST

公共参数：IOT公共参数

业务参数（bizContent）：

| 参数名      | 必选 | 类型    | 说明                        |
| :---------- | :--- | :------ | :-------------------------- |
| scene       | 是   | String  | 场景标签                    |
| limit       | 否   | Int     | 获取数据量（建议3，最多10） |
| withPlayUrl | 否   | Boolean | 是否返回播放URL             |
| qualityFlag | 否   | Boolean | 是否下发音质                |

- 算法接口，最好实名登录
- 最佳实践：

> {"limit":"3","scene":"驾车逐风"}

请求示例：

```
http://openapi.music.163.com/openapi/music/basic/scene/radio/get?appId=a301020000000000746f96a196e52e07&device={"deviceType":"openapi","os":"openapi","appVer":"0.1","channel":"iotapitest","model":"kys","deviceId":"357","brand":"iotapitest","osVer":"8.1.0","clientIp":"192.168.0.1"}&timestamp=1713856845880&accessToken=sbea2debceadb9d6e4eb4a1c85529cc8fb7c4e3e91863147b&bizContent={"qualityFlag":true,"scene":"欧美","limit":1,"withPlayUrl":true}&sign=Uv6a7FVuFeHBONc6cIbYLrvj0pigbBBbPQEFyDaEz5GxohYtaz3v16Ygy%2BLyXiYlZq729lIcQEMNSvE2i%2Flls9t0R6geIvcQKeexUUjmlVfvNiz5JQB1LBqu0SqXGEHOD1yp%2FSkgDtaW48DDnueJKmR%2BOy7Deg0eG0vvE%2B%2FVlUA1K95HEyqRAMc4XnQ0FwwsdAvnlxW01d51Hd8C%2FgI%2BtiQVv8f0CdYn0tWPYl1pETfmik9CcLDLZ4wcHbN6zCLs3XhmQBKIuJxSNF3scvyDzRwmjEZFa3VNumM4%2FJuZI7Nmji3rRlGe1s3UkvuGQyyrO1oAkUHRqQGJV4Nz9NDvGg%3D%3D
```

返回参数说明

| 参数名           | 类型         | 说明                                |
| :--------------- | :----------- | :---------------------------------- |
| id               | String       | 歌曲id                              |
| name             | String       | 歌曲名称                            |
| duration         | long         | 歌曲时长                            |
| albumName        | String       | 专辑名                              |
| albumId          | String       | 专辑Id                              |
| albumArtistId    | String       | 专辑艺人Id                          |
| albumArtistName  | String       | 专辑艺人名                          |
| artistId         | String       | 艺人Id                              |
| artistName       | String       | 艺人名                              |
| coverImgUrl      | String       | 封面Url                             |
| mvId             | String       | mvId                                |
| playUrl          | String       | 播放url                             |
| playFlag         | Boolean      | 是否可以播放（true，false）         |
| downloadFlag     | Boolean      | 是否可以下载歌曲（true，false）     |
| payPlayFlag      | Boolean      | 是否需要付费才能播放（true、false） |
| payDownloadFlag  | Boolean      | 是否需要付费才能下载（true、false） |
| vipFlag          | boolean      | 需要VIP才能播放和下载               |
| vipPlayFlag      | boolean      | 需要VIP才能播放                     |
| freeTrailFlag    | boolean      | 是否支持试听                        |
| freeTrail        | FreeTrail    | 试听起止时间，单位：s               |
| liked            | boolean      | 是否喜欢                            |
| songMaxBr        | int          | 歌曲原本的最大码率（已失效）        |
| userMaxBr        | int          | 用户能播放的最大码率（已失效）      |
| maxBrLevel       | String       | 歌曲拥有最大码率对应的level         |
| plLevel          | String       | 用户可播放歌曲最大码率对应的level   |
| dlLevel          | String       | 用户可下载歌曲最大码率对应的level   |
| level            | String       | 当前返回的歌曲码率对应的level       |
| songSize         | int          | 歌曲的大小                          |
| songMd5          | String       | 歌曲的MD5                           |
| songTag          | List<String> | 歌曲的曲风标签                      |
| songFee          | int          | 歌曲付费类型                        |
| br               | int          | 返回的歌曲码率                      |
| audioFlag        | int          | 是否有杜比：1                       |
| effects          | String       | 音效信息（目前仅杜比才有）          |
| privateCloudSong | boolean      | 是否云盘歌曲                        |
| qualities        | List<String> | 支持的音质列表                      |
| visible          | Boolean      | 是否有版权（true，false）           |

返回示例

```
{
  "code": 200,
  "subCode": null,
  "message": null,
  "data": [
    {
      "id": "DF3BF2BFD183E218AB3D2A9D890F33DF",
      "name": "这一生关于你的风景",
      "duration": 276234,
      "albumName": "这一生关于你的风景",
      "albumId": "CD4D07FA0979A6997C8DD0FF00F3634C",
      "albumArtistId": "08E4EF9D235DB86C975132C9105CB9D1",
      "albumArtistName": "隔壁老樊",
      "artistId": "08E4EF9D235DB86C975132C9105CB9D1",
      "artistName": "隔壁老樊",
      "coverImgUrl": "http://p1.music.126.net/72pkxsrTN_zUscdzMk5mMA==/109951164289743850.jpg",
      "mvId": null,
      "playUrl": "http://iot102.music.126.net/Yml6PWlvdCZjaGFubmVsPWlvdGFwaXRlc3Qmc2NlbmU9b3BlbmFwaQ/20240424152046/11e21a8971ee787b8323569f4d3f53e8/jdymusic/obj/wo3DlMOGwrbDjj7DisKw/14096464854/f9e3/1d0a/6be0/23e8ac25f47e8e6fc83707430c3cf14f.mp3",
      "br": 320000,
      "playFlag": true,
      "downloadFlag": false,
      "payPlayFlag": false,
      "payDownloadFlag": true,
      "vipFlag": false,
      "vipPlayFlag": false,
      "freeTrailFlag": false,
      "songFtFlag": false,
      "freeTrail": null,
      "freeTrialPrivilege": {
        "cannotListenReason": null,
        "resConsumable": false,
        "userConsumable": false
      },
      "playMaxbr": 0,
      "liked": false,
      "songMaxBr": 999000,
      "userMaxBr": 320000,
      "maxBrLevel": "hires",
      "plLevel": "exhigh",
      "dlLevel": "none",
      "level": "exhigh",
      "songSize": 11051565,
      "songMd5": "23e8ac25f47e8e6fc83707430c3cf14f",
      "songTag": [
        "流行",
        "华语流行"
      ],
      "emotionTag": null,
      "artists": [
        {
          "id": "08E4EF9D235DB86C975132C9105CB9D1",
          "name": "隔壁老樊"
        }
      ],
      "songFee": 8,
      "alg": "alg-music-rec_cm_openFM_ns",
      "audioFlag": null,
      "effects": null,
      "privateCloudSong": false,
      "qualities": [
        "skMusic",
        "jyMasterMusic",
        "jyEffectMusic",
        "hrMusic",
        "sqMusic",
        "hmusic",
        "mmusic",
        "lmusic"
      ],
      "visible": true
    }
  ]
}
```

备注：公共参数需要传入accessToken

### 每日推荐

/openapi/music/basic/recommend/songlist/get/v2

```
需申请接口组：云音乐推荐能力
需要用户实名登录（匿名也可以，有默认数据）
```

请求方式：GET

公共参数：IOT公共参数

业务参数（bizContent）：

| 参数名      | 必选 | 类型    | 说明                           |
| :---------- | :--- | :------ | :----------------------------- |
| limit       | 是   | Int     | 请求数据量（建议30首），最大40 |
| qualityFlag | 否   | Boolean | 是否下发音质                   |

- 取30到35首歌就行，和移动端保持一致

请求示例：

```
http://openapi.music.163.com/openapi/music/basic/recommend/songlist/get/v2?appId=a301010000000000aadb4e5a28b45a67&bizContent=%7B%22limit%22%3A100%7D&signType=RSA_SHA256&accessToken=x46c13d33a898ad1d257c5009a1daadfced5a1160176c2309y&device=%7B%22deviceType%22%3A%22andrwear%22%2C%22os%22%3A%22andrwear%22%2C%22appVer%22%3A%220.1%22%2C%22channel%22%3A%22hm%22%2C%22model%22%3A%22kys%22%2C%22deviceId%22%3A%22321%22%2C%22brand%22%3A%22hm%22%2C%22osVer%22%3A%228.1.0%22%7D&timestamp=1615446390779
```

返回参数说明

**Records参数（列表）**

| 参数名          | 类型         | 说明                                       |
| :-------------- | :----------- | :----------------------------------------- |
| id              | String       | 歌曲Id                                     |
| name            | String       | 歌曲名称                                   |
| duration        | long         | 时长                                       |
| artists         | List<Artist> | 艺人列表                                   |
| album           | Album        | 专辑信息                                   |
| playFlag        | Boolean      | 是否可以播放（true，false）                |
| downloadFlag    | Boolean      | 是否可以下载（true，false）                |
| payPlayFlag     | Boolean      | 是否需要付费才能播放（true、false）        |
| payDownloadFlag | Boolean      | 是否需要付费才能下载（true、false）        |
| vipFlag         | boolean      | 需要VIP才能播放和下载                      |
| vipPlayFlag     | boolean      | 需要VIP才能播放                            |
| liked           | boolean      | 是否喜欢                                   |
| songMaxBr       | int          | 歌曲原本的最大码率（已失效）               |
| userMaxBr       | int          | 用户能播放的最大码率（已失效）             |
| maxBrLevel      | String       | 歌曲拥有最大码率对应的level                |
| plLevel         | String       | 用户可播放歌曲最大码率对应的level          |
| dlLevel         | String       | 用户可下载歌曲最大码率对应的level          |
| coverImgUrl     | String       | 封面url                                    |
| songTag         | List<String> | 歌曲的曲风标签                             |
| alg             | String       | 算法推荐使用，播放数据上报接口需透传该字段 |
| songFee         | int          | 歌曲付费类型                               |
| qualities       | List<String> | 支持的音质列表                             |
| visible         | Boolean      | 是否有版权（true，false）                  |

**Qualities**

| 参数名        | 类型   | 说明       |
| :------------ | :----- | :--------- |
| dolbyMusic    | String | 杜比       |
| skMusic       | String | 沉浸环绕声 |
| jyMasterMusic | String | 超清母带   |
| jyEffectMusic | String | 高清臻音   |
| hrMusic       | String | hi-res     |
| sqMusic       | String | 无损       |
| hmusic        | String | 极高       |
| mmusic        | String | 较高       |
| lmusic        | String | 标准       |

**Artist**

| 参数名 | 类型   | 说明     |
| :----- | :----- | :------- |
| id     | String | 艺人Id   |
| name   | String | 艺人名称 |

**Album**

| 参数名 | 类型   | 说明     |
| :----- | :----- | :------- |
| id     | String | 专辑Id   |
| name   | String | 专辑名称 |

返回示例

```
{
  "code": 200,
  "subCode": null,
  "message": null,
  "data": [
    {
      "id": "EA0F367B5EEF238F97287FBA5011E0A3",
      "name": "风驶过之后",
      "duration": 164039,
      "artists": [
        {
          "id": "8C2B665260890DA77C04FD70AAB62CDB",
          "name": "YOUNG"
        },
        {
          "id": "2A8F4234209EDFF7BABDC3DD2CFBABC2",
          "name": "果妹"
        }
      ],
      "album": {
        "id": "D495CF6A19D85265DAF0EFA42DA04474",
        "name": "风驶过之后"
      },
      "playFlag": true,
      "downloadFlag": true,
      "payPlayFlag": false,
      "payDownloadFlag": false,
      "vipFlag": false,
      "liked": false,
      "coverImgUrl": "http://p1.music.126.net/ZX4IU3ZFSnkcfxBoJfkjkQ==/109951168636865566.jpg",
      "vipPlayFlag": false,
      "accompanyFlag": null,
      "songMaxBr": 999000,
      "userMaxBr": 999000,
      "maxBrLevel": "hires",
      "plLevel": "hires",
      "dlLevel": "hires",
      "songTag": [
        "嘻哈说唱",
        "流行说唱",
        "地域说唱"
      ],
      "alg": "alg-music-rec_cm_openDaily_pf_i2i",
      "privateCloudSong": false,
      "freeTrailFlag": false,
      "songFtFlag": false,
      "freeTrialPrivilege": {
        "cannotListenReason": null,
        "resConsumable": false,
        "userConsumable": false
      },
      "songFee": 8,
      "playMaxbr": 999000,
      "qualities": [
        "skMusic",
        "jyMasterMusic",
        "jyEffectMusic",
        "hrMusic",
        "sqMusic",
        "hmusic",
        "mmusic",
        "lmusic"
      ],
      "visible": true
    }
  ]
}
```

备注：公共参数需要传入accessToken

## 四、推荐-歌单类 API

### 获取推荐歌单列表

/openapi/music/basic/recommend/playlist/get

- 获取到推荐给当前用户的歌单信息，需要用户匿名或实名登录

```
- 有运营位，可配置指定歌单在推荐页首页位置，联系云音乐同事
```

请求方式：GET/POST

公共参数：IOT公共参数

业务参数（bizContent）：

| 参数名 | 必选 | 类型 | 说明               |
| :----- | :--- | :--- | :----------------- |
| limit  | 是   | Int  | 请求数据量，建议30 |
| offset | 是   | Int  | 偏移量             |

- 算法接口，每次请求都会重推，不要超过300，如果单次拿的过多，会导致推荐结果极大浪费

请求示例：

```
http://openapi.music.163.com/openapi/music/basic/recommend/playlist/get?bizContent%3d%7b%22limit%22%3a%2210%22%2c%22offset%22%3a%220%22%7d%26appId%3da301010000000000aadb4e5a28b45a67%26signType%3dRSA_SHA256%26accessToken%3d9ffc6030fb9b8d186a33d45d32779638907ef86e8d889918bd%26appSecret%3dde6882f913d59560c9f37345f4cb0053%26device%3d%7b%22deviceType%22%3a%22andrwear%22%2c%22os%22%3a%22otos%22%2c%22appVer%22%3a%220.1%22%2c%22channel%22%3a%22hm%22%2c%22model%22%3a%22kys%22%2c%22deviceId%22%3a%22357%22%2c%22brand%22%3a%22hm%22%2c%22osVer%22%3a%228.1.0%22%7d%26timestamp%3d1609751129255
```

返回参数说明

**Records参数（列表）**

| 参数名          | 类型         | 说明               |
| :-------------- | :----------- | :----------------- |
| id              | String       | 歌单Id             |
| name            | String       | 歌单名称           |
| describe        | String       | 歌单描述           |
| coverImgUrl     | String       | 歌单封面url        |
| creatorNickName | String       | 创建者昵称         |
| playCount       | String       | 播放量             |
| subscribedCount | String       | 收藏量             |
| tags            | List<String> | 标签               |
| createTime      | long         | 创建时间（时间戳） |
| subed           | boolean      | 是否收藏           |

返回示例

```
{
    "code":200,
    "subCode":null,
    "message":null,
    "data":{
        "recordCount":1301,
        "records":[
            {
                "id":"EC1C091CD575E0143D1A12672904BEB2",
                "name":"[欧美私人订制] 最懂你的欧美推荐 每日更新35首",
                "coverImgUrl":"http://p3.music.126.net/ov41Jb2wGPGo8XJsMPiabg==/109951164273699524.jpg",
                "describe":"收藏专属于你的欧美日推每天和喜欢的欧美音乐不期而遇",
                "creatorNickName":"网易云音乐",
                "playCount":210376736,
                "subscribedCount":2679925,
                "tags":[
                    "欧美"
                ],
                "createTime": 0,
                "subed":false
            }
        ]
    }
}
```

### 获取雷达歌单

/openapi/music/basic/playlist/radar/get

雷达歌单介绍

```
- 全新的歌曲推荐功能，可以基于历史口味和实时偏好，为每位用户每天生成一份完全个性化的歌单。
- 用户虽然使用的是相同的“雷达”，但每个人看到的歌曲列表、歌单封面等都不一样，形成了在同一份歌单下听不同歌曲
```

- 需要用户实名登录，否则拿到的是默认数据

请求方式：GET/POST

公共参数：IOT公共参数

业务参数（bizContent）：

| 参数名            | 必选 | 类型    | 说明                      |
| :---------------- | :--- | :------ | :------------------------ |
| originalCoverFlag | 否   | Boolean | 下发无水印封面，默认false |

请求示例：

```
http://openapi.music.163.com/openapi/music/basic/playlist/radar/get?accessToken=wb762fd61e274ea64cba6d4b03f13d67fc8c6a7a5a03023s&appId=a301020000000000746f96a196e52e07&device=%7B%22deviceType%22:%22openapi%22,%22os%22:%22openapi%22,%22appVer%22:%220.1%22,%22channel%22:%22iotapitest%22,%22model%22:%22kys%22,%22deviceId%22:%22357%22,%22brand%22:%22iotapitest%22,%22osVer%22:%228.1.0%22,%22clientIp%22:%22192.168.0.1%22%7D&sign=A%2BBqA14ykTGbjTyxhceByQbtwsx7ELpD1PlZaStWowfseaTnJ0r6%2BzSnXpH58IoNJag5ZWwTL%2FUW5a6RpTT7pmdvTUEq%2F3Nd4t0JJiNUiTCOB6inXsUcP%2BU8z0bTK2nQWIGJEyb7bfWLho0nrnQdbtUnwL9XZM4AA%2FYPV7dRdMGxIA26a2%2BqXUfUT00Ihc9mJ6ZVkIP6clfdG8c9RfIqRafs8qBsZjzTVHC9Mc61Ev6FsoBreBQ39GIiwJgvY6aVITH4Kpt9jGN2bl%2BTaEhuZ0jVPvfyPUmtTEWdfAor5z%2BNJkqxwJW3LHJgRNdXlLxP%2F%2BONpijJNbzCjT9bNCkS4w%3D%3D&signType=RSA_SHA256&timestamp=1708420459736
```

返回参数说明

| 参数名          | 类型         | 说明           |
| :-------------- | :----------- | :------------- |
| id              | String       | 歌单Id         |
| name            | String       | 歌单名称       |
| coverImgUrl     | String       | 歌单封面url    |
| describe        | String       | 歌单描述       |
| creatorNickName | String       | 创建者昵称     |
| playCount       | String       | 播放量         |
| subscribedCount | String       | 收藏量         |
| tags            | List<String> | 标签           |
| createTime      | String       | 创建时间       |
| subed           | boolean      | 是否收藏       |
| trackCount      | int          | 歌单下歌曲总数 |
| specialType     | int          | 歌单类型       |
| category        | String       | 分类           |

- 后续会不定期新增雷达歌单

返回示例

```
{
  "code": 200,
  "subCode": null,
  "message": null,
  "data": [
    {
      "id": "B1C86AB6C068730F51E99C8CE6549A13",
      "name": "今天从《小小》听起|私人雷达",
      "coverImgUrl": "http://p1.music.126.net/ugsmfOIvsoL_rl0xFvwa-g==/109951165502618561.jpg",
      "describe": "你爱的歌，值得反复聆听\n私人雷达，每日更新，收藏你的最爱",
      "creatorNickName": "云音乐私人雷达",
      "playCount": 18221877248,
      "subscribedCount": 36631600,
      "tags": [],
      "createTime": 1577330551437,
      "subed": false,
      "trackCount": 35,
      "specialType": 100,
      "category": null
    },
    {
      "id": "532B326DCEF5C6722E0E9537FF243547",
      "name": "听你爱的星辰大海|华语私人雷达",
      "coverImgUrl": "http://p1.music.126.net/k5U4NnqLx6w0Qda4YBznTQ==/109951165664928995.jpg",
      "describe": "全都是耐听的华语好歌\n这里是你的专属华语精选\n收藏订阅，歌荒，不存在的事",
      "creatorNickName": "云音乐官方歌单",
      "playCount": 1903984128,
      "subscribedCount": 7274239,
      "tags": [],
      "createTime": 1559735469152,
      "subed": false,
      "trackCount": 35,
      "specialType": 100,
      "category": null
    },
    {
      "id": "4D16AE06008B50B896AA792B7243F55D",
      "name": "还在听《大海》吗|时光雷达",
      "coverImgUrl": "http://p1.music.126.net/E300Rkl6CkGgNHpvy4fgsQ==/109951165658171592.jpg",
      "describe": "你曾经挚爱的那些歌，现在还记得吗",
      "creatorNickName": "云音乐私人雷达",
      "playCount": 889814976,
      "subscribedCount": 3165669,
      "tags": [],
      "createTime": 1604556362475,
      "subed": true,
      "trackCount": 30,
      "specialType": 100,
      "category": null
    },
    {
      "id": "44050104EDB777213C6EA0B48022E9A8",
      "name": "Rohith Pai Kasturi喊你来听新歌|新歌雷达",
      "coverImgUrl": "http://p1.music.126.net/cwHGYePZUzgpTK-VERFEHw==/109951168868653210.jpg",
      "describe": "找到你爱的歌手\n新鲜发行的歌曲 \n都在新歌雷达",
      "creatorNickName": "云音乐私人雷达",
      "playCount": 146697552,
      "subscribedCount": 531152,
      "tags": [],
      "createTime": 1603418924191,
      "subed": false,
      "trackCount": 30,
      "specialType": 100,
      "category": null
    },
    {
      "id": "4387B4BC956AC7FC36980C80C1433459",
      "name": "费玉清(你的关注)与你相遇|乐迷雷达",
      "coverImgUrl": "http://p1.music.126.net/xWZScU_Tpd59Q_zDbxa6Xw==/109951165665097645.jpg",
      "describe": "你最爱的歌手在这里",
      "creatorNickName": "云音乐私人雷达",
      "playCount": 171800624,
      "subscribedCount": 804197,
      "tags": [],
      "createTime": 1604972986023,
      "subed": false,
      "trackCount": 30,
      "specialType": 100,
      "category": null
    },
    {
      "id": "A0EFE2F006290E3C2ACF46FE6F527BD2",
      "name": "从《人体艺术》开启宝藏音乐环游|宝藏雷达",
      "coverImgUrl": "http://p1.music.126.net/5sQ0Dmz4_nJMYtD0UXBs6w==/109951168645408205.jpg",
      "describe": "令你心动的宝藏歌曲\n可能都是在不经意间出现的\n每天来寻找 会有不同收获",
      "creatorNickName": "云音乐私人雷达",
      "playCount": 265300832,
      "subscribedCount": 1115602,
      "tags": [],
      "createTime": 1606987907739,
      "subed": false,
      "trackCount": 30,
      "specialType": 100,
      "category": null
    }
  ]
}
```



## 五、日推 MIX

### 日推mix

/openapi/music/basic/recommend/daily/mix

```
根据用户听歌喜好，推荐主体场景，默认前两个是日推和私人漫游，兜底6个卡片
```

请求方式：GET/POST

公共参数：IOT公共参数

业务参数（bizContent）：暂无

请求示例：

```
http://openapi.music.163.com/openapi/music/basic/recommend/daily/mix?accessToken=w6c762fd61e274ea64cba6d4b03f13d67fc8c6a7a5a03023s&appId=a301020000000000746f96a196e52e07&device={"deviceType":"openapi","os":"openapi","appVer":"0.1","channel":"iotapitest","model":"kys","deviceId":"357","brand":"iotapitest","osVer":"8.1.0","clientIp":"192.168.0.1"}&timestamp=1739331344525&sign=aPGjxBjp43tern4RcExHChGjgXjaqm6D43%2BhxQZ6gYZyyeC890NP97RKJOVUMYtuzQkrgzQtt27Q%2Fk1ppzP76GX%2BtHRm69DJXERMNOjAkvuvRszu7mTNHnzqnS0ljxmrGfBx4vOh4WuL4v3Xy1dDoDbM9QTHwaza1aNOwBJefuUbSE8paRkLCFy5k1py0l75dObkexWnbmBhvT6b817rKDP7ic2lK9D85tTVb6xsuZB2YnFFU3V84bPk9xWH7ToEf19c%2FirBd%2BR3knfOwGQkAsqPeeVOAnQXTxCtwGk2VN736VntrrWOFfKqjhMLSqkpA%2BXRpeyv%2Bvp%2FM%2B0fvM5S1w%3D%3D
```

返回参数说明

**blocks（列表）**

| 参数名          | 类型    | 说明                 |
| :-------------- | :------ | :------------------- |
| title           | String  | 标题                 |
| subTitle        | String  | 主题模块名           |
| simplifiedTitle | String  | 简要描述             |
| imageInfo       | ImageVO | 封面信息             |
| resourceId      | String  | 资源id               |
| resourceType    | String  | 资源类型，见下方枚举 |
| extData         | List    | 额外信息             |

**ImageVO**

| 参数名         | 类型   | 说明             |
| :------------- | :----- | :--------------- |
| url            | String | 图片地址         |
| onImageIconUrl | String | 附加在图上的图标 |

**resourceType**

| 资源类型       | 模块     | 对应接口                                                     |
| :------------- | :------- | :----------------------------------------------------------- |
| daily_song_rec | 每日推荐 | [/openapi/music/basic/recommend/songlist/get/v2](https://developer.music.163.com/st/developer/document?docId=68d4ad2a5f92475f98a3cf920ea96922) |
| fm             | 私人漫游 | [/openapi/music/basic/private/fm/roaming/song/list](https://developer.music.163.com/st/developer/document?docId=1c29124f5b6f4f879d173be0b175dded) |
| radar          | 私人雷达 | [/openapi/music/basic/playlist/song/list/get/v3](https://developer.music.163.com/st/developer/document?docId=25277f8b1b6f43deac8a5ccc5340757d) |
| another_radar  | 其他雷达 | [/openapi/music/basic/playlist/song/list/get/v3](https://developer.music.163.com/st/developer/document?docId=25277f8b1b6f43deac8a5ccc5340757d) |
| song_fm        | 相似歌曲 | [/openapi/music/basic/private/fm/roaming/song/list](https://developer.music.163.com/st/developer/document?docId=707058df01fe40288a82ea3581e9e935) |
| artist_fm      | 相似艺人 | [/openapi/music/basic/private/fm/roaming/song/list](https://developer.music.163.com/st/developer/document?docId=0f4b11d5ec5e43379086226154efe4db) |
| tag_daily_rec  | 风格日推 | [/openapi/music/basic/song/daily/style/get](https://developer.music.163.com/st/developer/document?docId=27083bea44d340c2901662063db34505) |
| hot_song_board | 热歌榜   | [/openapi/music/basic/playlist/song/list/get/v3](https://developer.music.163.com/st/developer/document?docId=25277f8b1b6f43deac8a5ccc5340757d) |
| soar_board     | 飙升榜   | [/openapi/music/basic/playlist/song/list/get/v3](https://developer.music.163.com/st/developer/document?docId=25277f8b1b6f43deac8a5ccc5340757d) |
| new_song_board | 新歌榜   | [/openapi/music/basic/playlist/song/list/get/v3](https://developer.music.163.com/st/developer/document?docId=25277f8b1b6f43deac8a5ccc5340757d) |
| user_like      | 心动模式 | [/openapi/music/basic/song/play/intelligence/get](https://developer.music.163.com/st/developer/document?docId=fba3f9b1fdec4c31aee5d6da383d794c) |
| mood           | 心情氛围 | [/openapi/music/basic/playlist/song/list/get/v3](https://developer.music.163.com/st/developer/document?docId=25277f8b1b6f43deac8a5ccc5340757d) |
| once_hear      | 曾经爱听 | [/openapi/music/basic/playlist/song/list/get/v3](https://developer.music.163.com/st/developer/document?docId=25277f8b1b6f43deac8a5ccc5340757d) |

**extData**

| 参数名     | 类型   | 说明     |
| :--------- | :----- | :------- |
| playlist   | String | 红心歌单 |
| songId     | String | 心动歌曲 |
| tagId      | String | 标签id   |
| categoryId | String | 分类id   |

**type请求示例**

每日推荐

```
{"limit":"30","qualityFlag":"true"}
```

私人漫游

```
{"limit":"3","type":"mode","code":"DEFAULT","sourceType":"","sourceIds":"[]"}
```

私人雷达、其他雷达

```
{"playlistId":"xxxx"}
```

相似歌曲

```
{"limit":"3","type":"mode","code":"SIMILAR","sourceType":"song","sourceIds":"["xxx","xxx","xxx"]"}
```

相似艺人

```
{"limit":"3","type":"mode","code":"SIMILAR","sourceType":"artist","sourceIds":"["xxx","xxx","xxx"]"}
```

风格日推

```
{"categoryId":"xxx","tagId":"xxx","songId":"xxx","limit":"xx","qualityFlag":"xxx"}
```

热歌榜、飙升榜、新歌榜

```
{"playlistId":"xxxx"}
```

心动模式

- 心动模式的前提条件（包含匿名用户）：

1：有红心歌单 2：红心歌单有红心歌曲

```
{"playlistId":"xxx","songId":"xxx","type":"fromPlayOne"}
```

心情氛围

```
{"playlistId":"xxxx"}
```

曾经爱听

```
{"playlistId":"xxxx"}
```

**返回示例**

```
{
  "code": 200,
  "subCode": null,
  "message": null,
  "data": {
    "title": null,
    "blocks": [
      {
        "title": "每日推荐 | 从「山海入梦来」听起",
        "subTitle": "每日推荐",
        "simplifiedTitle": "符合你口味的新鲜好歌",
        "block": null,
        "imageInfo": {
          "url": "http://p1.music.126.net/J6P3-gaX9dc74tHy7ZmGgg==/109951166292632577.jpg",
          "onImageIconUrl": "https://p6.music.126.net/obj/wonDlsKUwrLClGjCm8Kx/30907224788/a970/3a60/eca4/72cd11360633d346f26b7dc440333f1a.png?imageView=1&type=webp%7CimageView&thumbnail=180y180",
          "onImageText": null
        },
        "resourceId": "073610A123C7741107A025EC36C91317",
        "resourceType": "daily_song_rec",
        "extData": null
      },
      {
        "title": "你的红心歌曲和更多相似推荐",
        "subTitle": "心动模式",
        "simplifiedTitle": "红心歌曲和相似推荐",
        "block": null,
        "imageInfo": {
          "url": "http://p1.music.126.net/FgpAVmwT8GwMSIbWff8dXA==/109951166353341462.jpg",
          "onImageIconUrl": null,
          "onImageText": null
        },
        "resourceId": null,
        "resourceType": "user_like",
        "extData": {
          "playlist": "339F76C34F3A6657778D474B982FB472",
          "songId": "02DFFB0AC2C276F21243E1BF352E6BA1"
        }
      },
      {
        "title": "如果",
        "subTitle": "私人漫游",
        "simplifiedTitle": "多种听歌模式随心播放",
        "block": null,
        "imageInfo": {
          "url": "http://p1.music.126.net/D1af5MguZzSSGqBqdDfV0A==/109951165798772044.jpg",
          "onImageIconUrl": "https://p6.music.126.net/obj/wonDlsKUwrLClGjCm8Kx/30908042328/47e0/ac4b/1a84/f708442d389647aa320608fa60d4eadd.png?imageView=1&type=webp%7CimageView&thumbnail=180y180",
          "onImageText": null
        },
        "resourceId": "4AEBAF0BFE91CC58CB9250758F6ACA14",
        "resourceType": "fm",
        "extData": null
      },
      {
        "title": "今天从《这世界那么多人》听起",
        "subTitle": "私人雷达",
        "simplifiedTitle": "你爱的歌值得反复聆听",
        "block": null,
        "imageInfo": {
          "url": "http://p1.music.126.net/LOTxqRjFm03VJEOHJbUqMw==/109951165944804127.jpg",
          "onImageIconUrl": null,
          "onImageText": null
        },
        "resourceId": "387D2C823B5855A7CDBC9267591A2A81",
        "resourceType": "radar",
        "extData": null
      },
      {
        "title": "出现又离开 (Live)、曾经是情侣 (Live)、男孩 (Live)",
        "subTitle": "相似歌曲",
        "simplifiedTitle": "从你喜欢的歌听起",
        "block": null,
        "imageInfo": {
          "url": "http://p1.music.126.net/mAV2OH6nPJd4XLwn80kwpA==/109951164054054313.jpg",
          "onImageIconUrl": null,
          "onImageText": null
        },
        "resourceId": "[\"B4584FB72DCD09E5B6EDF227CE68F26A\",\"FED107E0100BC9D33031AEC0DE57ED42\",\"278D189F3227303A267CAAF22DD20C5C\"]",
        "resourceType": "song_fm",
        "extData": null
      },
      {
        "title": "宋冬野、赵雷、马頔",
        "subTitle": "相似艺人",
        "simplifiedTitle": "从你喜欢的艺人听起",
        "block": null,
        "imageInfo": {
          "url": "http://p1.music.126.net/E0naLXtRIBuB_f6RvlBscg==/109951162811539164.jpg",
          "onImageIconUrl": null,
          "onImageText": null
        },
        "resourceId": "[\"7A02894166BF22C7BD2AA95AE1ABF6C4\",\"7F85B50A1A2EA33990BC7633FCD32A15\",\"E857DB429ED5D14C5F9E2B1EC4CE2AF2\"]",
        "resourceType": "artist_fm",
        "extData": null
      },
      {
        "title": "蜜湖、一路向北、第一万零一次告白",
        "subTitle": "摇滚日推",
        "simplifiedTitle": "你喜欢的摇滚歌曲",
        "block": null,
        "imageInfo": {
          "url": "http://p1.music.126.net/Tet2yVBY1VlhGif3xEpStQ==/109951164867152185.jpg",
          "onImageIconUrl": null,
          "onImageText": null
        },
        "resourceId": "824010B9756A2CCA9D30B198A64AF9D8",
        "resourceType": "tag_daily_rec",
        "extData": {
          "tagId": 10021,
          "categoryId": 1000
        }
      },
      {
        "title": "独自听歌 | 漫步城市的民谣旋律",
        "subTitle": "独自听歌",
        "simplifiedTitle": "懂你情绪的歌单",
        "block": null,
        "imageInfo": {
          "url": "http://p1.music.126.net/xh8PiWA5HuYazbdqEddKMA==/109951168650981742.jpg",
          "onImageIconUrl": null,
          "onImageText": null
        },
        "resourceId": "32CCBF3A0944A41BEFAB7D82D830EECE",
        "resourceType": "mood",
        "extData": null
      },
      {
        "title": "你曾经听过的好歌",
        "subTitle": "曾经爱听",
        "simplifiedTitle": "你曾经听过的好歌",
        "block": null,
        "imageInfo": {
          "url": "http://p1.music.126.net/A6VByArTeykL0EkmBzGv_A==/109951166183733920.jpg",
          "onImageIconUrl": null,
          "onImageText": null
        },
        "resourceId": "F7F121EC4965B917444F61FDE3EE6C71",
        "resourceType": "once_hear",
        "extData": null
      }
    ]
  }
}
```

## 六、查询歌曲

### 批量查询歌单详情

/openapi/music/basic/playlist/detail/list

请求方式：GET/POST

公共参数：IOT公共参数

业务参数（bizContent）：

| 参数名      | 必选 | 类型         | 说明                                                 |
| :---------- | :--- | :----------- | :--------------------------------------------------- |
| playlistIds | 是   | List<String> | 歌曲Id列表，序列化成json String；限制为500个Id及以下 |

- 最佳实践：

> {"playlistIds":["7747FEA04606F9838B75B022F81508BB","87621E9FB0B776C4EF38922B6D8559A7","C6F25F83CEB3993C61A1968CAABB417F"]}

请求示例：

```
http://openapi.music.163.com/openapi/music/basic/playlist/detail/list?appId=a301020000000000746f96a196e52e07&device=%7B%22deviceType%22%3A%22andrcar%22%2C%22os%22%3A%22andrcar%22%2C%22appVer%22%3A%220.1%22%2C%22channel%22%3A%22didi%22%2C%22model%22%3A%22kys%22%2C%22deviceId%22%3A%22357%22%2C%22brand%22%3A%22didi%22%2C%22osVer%22%3A%228.1.0%22%2C%22clientIp%22%3A%22192.168.0.1%22%7D&accessToken=wb6c762fd61e274ea64cba6d4b03f13d67fc8c6a7a5a03023s&timestamp=1702455415674&playlistIds=356AD31B6D8DB20A28885E18032E618B
```

返回参数说明

| 参数名          | 类型         | 说明           |
| :-------------- | :----------- | :------------- |
| id              | String       | 歌单Id         |
| name            | String       | 歌单名称       |
| describe        | String       | 歌单描述       |
| coverImgUrl     | String       | 歌单封面url    |
| creatorNickName | String       | 创建者昵称     |
| playCount       | String       | 播放量         |
| subscribedCount | String       | 收藏量         |
| tags            | List<String> | 标签           |
| creatorId       | String       | 歌单创建人Id   |
| createTime      | String       | 创建时间       |
| subed           | boolean      | 是否收藏       |
| trackCount      | int          | 歌单下歌曲总数 |
| specialType     | int          | 歌单类型       |

歌单类型

| specialType | 说明     |
| :---------- | :------- |
| 0           | 普通歌单 |
| 5           | 红心歌单 |
| 10          | 置顶歌单 |
| 20          | 尾部歌单 |
| 100         | 官方歌单 |
| 200         | 视频歌单 |
| 300         | 分享歌单 |

| code | 说明           |
| :--- | :------------- |
| 200  | 请求正常       |
| 404  | 获取资源不存在 |
| 500  | 系统错误       |

返回示例

```
{
  "code": 200,
  "subCode": null,
  "message": null,
  "data": [
    {
      "id": "356AD31B6D8DB20A28885E18032E618B",
      "name": "周海媚参演原声集|一代人心中最美的周芷若",
      "coverImgUrl": "http://p2.music.126.net/WzwcQGO24imYrO1GrkHSbw==/109951169157723223.jpg",
      "describe": "12日晚，周海媚工作室发文透露周海媚因医治无效于12月11日病逝，享年57岁，作为一名优秀的演员，周海媚生前参演过多部的影视作品，代表作有《倚天屠龙记》《射雕英雄传》《武媚娘传奇》《香蜜沉沉烬如霜》等。\n\n一代人心中最美的周芷若，一路走好。",
      "creatorNickName": "Beth丝丝",
      "playCount": 164424,
      "subscribedCount": 810,
      "tags": null,
      "createTime": 0,
      "subed": false,
      "trackCount": 19,
      "specialType": 0,
      "category": null,
      "creatorId": "AB3C06E41A9F570D2F375FC0CB53EFFC"
    }
  ]
}
```





























