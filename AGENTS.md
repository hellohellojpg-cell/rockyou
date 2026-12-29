# ROCKYOU 工程交付

每轮任务书明确要求阅读本文件。各执行者独立分支，默认串行。开工先 git fetch origin，基于最新 origin/main。开发者交付改前、改后、访客影响、测试证据与未验证项。仅发布负责人操作下列私有状态，其他执行者交给负责人整合。

## 一次配置
发布克隆使用 Node 24。核对仓库外既有 state.json 的 boundary.commit 与线上 version.json、origin/main 一致。若不符先核查上次部署及登记，不得强制初始化或跳过历史。用 git config --local rockyou.updateState "<私有目录绝对路径>" 配置此克隆，或使用 ROCKYOU_UPDATE_STATE 环境变量。原 CLI 不读取 git config，调用时显式传 --state-dir 或设置同一环境变量。多机交接先核验发布记录，勿提交私有目录。

## 每轮交付
1. 在干净整合候选执行 node scripts/updates/release.mjs prepare。记录完整候选 SHA 和草稿 ID，结合差异与实测提交事实清单，待核不等于已实现。只做内部维护也要报告。不得自动套写文案。
2. GPT 起草，用户决定发公告或跳过。发公告依 README 使用 import-copy、show、preview，用户确认具体预览后才 approve 并单独提交公告。跳过不改系统条目。个人动态独立。代码或稿件改变重新审核。
3. 用户明确授权上线后，本地生成最终提交，保留候选祖先关系。再次 git fetch origin，在最终提交执行 node scripts/updates/release.mjs check <完整候选SHA> publish 或将 publish 换为 skip。失败停止，校验通过后仅推送该最终提交，禁止强推。本脚本不自动推送，不能替代人工授权。
4. 等待 Pages 成功，核实线上页面并按 README 执行 release-record --commit <最终SHA> --candidate <候选SHA> --check-url https://rockyou.cn/version.json，传入原私有目录。跳过公告同样登记。失败保留旧边界并报告待核。
5. 报告必须列出基线、候选、事实清单、公告决定、校验结果、正式 SHA、线上版本、登记结果及回退点。未发布项写待执行。缺项不视作发布完成。
