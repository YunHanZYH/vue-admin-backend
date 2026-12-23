//引入模块
const express = require("express");
const mysql = require("mysql2/promise");
const cors = require("cors");

//创建express实例
const app = express();
//开启跨域
app.use(cors());
//解析post的json参数
app.use(express.json());

//创建数据库连接池
const pool = mysql.createPool({
  host: "localhost",
  port: 3307,
  user: "root",
  password: "123456",
  database: "vue_admin_db",
  charset: "utf8mb4",
});

//接口1：查询用户列表(支持用户名搜索)GET /api/user/list
app.get("/api/user/list", async (req, res) => {
  try {
    let { page = 1, pageSize = 5, username = "" } = req.query;
    page = Number(page);
    pageSize = Number(pageSize);
    const offset = (page - 1) * pageSize;

    let sql;
    let params = [];
    if (username) {
      // 有搜索关键词，模糊查询
      sql = "SELECT * FROM sys_user WHERE username LIKE ? LIMIT ?,?";
      params = [`%${username}%`, offset, pageSize];
    } else {
      // 无关键词，查全部
      sql = "SELECT * FROM sys_user LIMIT ?,?";
      params = [offset, pageSize];
    }

    const [list] = await pool.query(sql, params);

    // 统计符合搜索条件的总条数
    let countSql;
    let countParams = [];
    if (username) {
      countSql = "SELECT COUNT(*) AS total FROM sys_user WHERE username LIKE ?";
      countParams = [`%${username}%`];
    } else {
      countSql = "SELECT COUNT(*) AS total FROM sys_user";
    }
    const [countRes] = await pool.query(countSql, countParams);
    const total = countRes[0].total;

    res.json({
      code: 200,
      data: {
        list,
        total,
        page,
        pageSize,
      },
    });
  } catch (err) {
    console.log("列表查询报错：", err);
    res.json({ code: 500, msg: "获取列表失败" });
  }
});

//接口2：新增用户 POST /api/user/add
// 新增用户接口：用户名、昵称、手机号三重唯一校验，返回明确提示
app.post("/api/user/add", async (req, res) => {
  const { username, password, nickname, phone, email } = req.body;
  console.log("[新增]收到参数：", req.body);
  try {
    // 1.用户名查重
    const [userRows] = await pool.query(
      "SELECT * FROM sys_user WHERE username=?",
      [username],
    );
    if (userRows.length > 0) {
      return res.send({ code: 500, msg: "新增失败：用户名已经存在" });
    }
    // 2.昵称查重
    const [nickRows] = await pool.query(
      "SELECT * FROM sys_user WHERE nickname=?",
      [nickname],
    );
    if (nickRows.length > 0) {
      return res.send({ code: 500, msg: "新增失败：昵称已经存在" });
    }
    // 3.手机号查重
    const [phoneRows] = await pool.query(
      "SELECT * FROM sys_user WHERE phone=?",
      [phone],
    );
    if (phoneRows.length > 0) {
      return res.send({ code: 500, msg: "新增失败：手机号已经存在" });
    }
    // 全部校验通过才插入
    const insertSql = `INSERT INTO sys_user(username,password,nickname,phone,email) VALUES (?,?,?,?,?)`;
    await pool.query(insertSql, [username, password, nickname, phone, email]);
    res.send({ code: 200, msg: "新增成功" });
  } catch (err) {
    console.log("[新增 数据库报错完整信息]", err);
    // 数据库层面报错单独提示
    res.send({ code: 500, msg: `新增失败：数据库异常 ${err.sqlMessage}` });
  }
});

//接口3：删除用户 DELETE /api/user/del
// 删除用户接口（带详细日志）
// 删除接口，重点打印接收的id，定位传参问题
app.delete("/api/user/del", async (req, res) => {
  const { id } = req.body;
  if (!id) {
    return res.send({ code: 400, msg: "删除失败:没有拿到用户ID" });
  }
  try {
    const sql = "DELETE FROM sys_user WHERE id = ?";
    const [result] = await pool.query(sql, [id]);
    if (result.affectedRows > 0) {
      res.send({ code: 200, msg: "删除成功" });
    } else {
      res.send({ code: 400, msg: "删除失败:该ID用户不存在" });
    }
  } catch (err) {
    console.log(err);
    res.send({ code: 500, msg: "数据库删除异常" });
  }
});

//修改用户 PUT /api/user/edit
app.put("/api/user/edit", async (req, res) => {
  try {
    const { id, username, password, nickname, phone, email } = req.body;
    //增加判断：id不能为空
    if (!id) {
      return res.json({ code: 400, msg: "用户id不能为空,禁止更新全部数据" });
    }
    const sql =
      "UPDATE sys_user SET username=?,password=?,nickname=?,phone=?,email=? WHERE id=?";
    await pool.query(sql, [username, password, nickname, phone, email, id]);
    res.json({ code: 200, msg: "修改成功" });
  } catch (err) {
    console.log("修改报错：", err);
    res.json({ code: 500, msg: "修改失败" });
  }
});

//接口4：登录POST /api/login
app.post("/api/user/login", async (req, res) => {
  try {
    const { username, password } = req.body;
    console.log("收到登录参数：", username, password);
    const sql = "SELECT * FROM sys_user WHERE username=? AND password=?";
    console.log("执行SQL:", sql);
    const [rows] = await pool.query(sql, [username, password]);
    console.log("查询结果：", rows);
    if (rows.length > 0) {
      res.json({
        code: 200,
        msg: "登录成功",
        token: "admin-token-123456",
      });
    } else {
      res.json({
        code: 400,
        msg: "账号或者密码错误",
      });
    }
  } catch (err) {
    console.log("【登录SQL报错详情】", err);
    res.json({
      code: 500,
      msg: "数据库错误",
    });
  }
});

//监听端口3000
app.listen(3000, () => {
  console.log("后端服务启动,地址:http://localhost:3000");
});
