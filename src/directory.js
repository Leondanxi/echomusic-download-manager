/**
 * 目录授权管理。
 *
 * 宿主只给 DirectoryRef（id/name/access/kind/available/displayPath），文件操作一律用
 * {kind:'directory-file', directoryId, relativePath}，不拼接裸路径。
 * 因此"记忆上次目录"存的是 id，启动时用 listDirectoryGrants() 复核是否仍然可用。
 */

export class DirectoryManager {
  constructor(ctx, getSettings, saveSettings) {
    this.ctx = ctx;
    this.getSettings = getSettings;
    this.saveSettings = saveSettings;
    this.grants = [];
  }

  async refresh() {
    try {
      const res = await this.ctx.fs.listDirectoryGrants();
      this.grants = Array.isArray(res) ? res : (res?.grants ?? res?.directories ?? []);
    } catch (error) {
      console.warn("[echo-download] 读取目录授权失败", error?.message || error);
      this.grants = [];
    }
    return this.grants;
  }

  getGrants() {
    return this.grants;
  }

  findAvailable(id) {
    if (!id) return null;
    return this.grants.find((g) => g.id === id && g.available !== false) ?? null;
  }

  findAny(id) {
    if (!id) return null;
    return this.grants.find((g) => g.id === id) ?? null;
  }

  /** 当前生效的下载目录：默认目录 → 上次目录 → 任一可用目录 */
  async resolveTarget(preferredId = "") {
    if (!this.grants.length) await this.refresh();
    const settings = this.getSettings();
    const candidates = [preferredId, settings.lastDirectoryId, settings.directoryId].filter(Boolean);
    for (const id of candidates) {
      const hit = this.findAvailable(id);
      if (hit) return hit;
    }
    return this.grants.find((g) => g.available !== false) ?? null;
  }

  /** 弹系统选择器，成功后写入"默认目录"与"上次目录" */
  async pick({ purpose = "保存下载的音乐", makeDefault = true } = {}) {
    const res = await this.ctx.fs.requestDirectory({
      access: "read-write",
      purpose,
      persist: true,
    });
    if (!res?.ok) {
      const error = new Error(res?.error?.message || "打开目录选择器失败");
      error.code = res?.error?.code;
      throw error;
    }
    if (res.canceled) return null;
    const dir = res.directory;
    this.grants = [...this.grants.filter((g) => g.id !== dir.id), dir];
    await this.saveSettings({
      lastDirectoryId: dir.id,
      lastDirectoryName: dir.name ?? "",
      ...(makeDefault ? { directoryId: dir.id, directoryName: dir.name ?? "" } : {}),
    });
    return dir;
  }

  /** 目录被撤销/移动后重新授权；同一路径会保留原 id */
  async reauthorize(id) {
    if (!this.grants.length) await this.refresh();
    const grant = this.findAny(id);
    if (!grant) throw new Error("该目录授权记录已不存在，请重新选择目录");
    const res = await this.ctx.fs.reauthorizeDirectoryGrant(id, {
      access: "read-write",
      purpose: "恢复下载目录访问",
    });
    if (!res?.ok) throw new Error(res?.error?.message || "重新授权失败");
    if (res.canceled) return null;
    await this.refresh();
    return res.directory ?? this.findAvailable(id);
  }

  /**
   * 把 DirectoryRef 转成绝对路径（仅在需要外部程序时使用）。
   * 宿主 displayPath 是展示用路径，这里只作为"尽力而为"的绝对路径，
   * 调用方必须对失败做降级处理。
   */
  absolutePathOf(dir, relativePath = "") {
    const base = dir?.displayPath || dir?.path || "";
    if (!base) return "";
    const sep = base.includes("\\") ? "\\" : "/";
    const normalizedBase = base.replace(/[\\/]+$/, "");
    const rel = String(relativePath || "").replace(/^[\\/]+/, "").replace(/\//g, sep);
    return rel ? `${normalizedBase}${sep}${rel}` : normalizedBase;
  }

  /** 目录可写性探测：建一个隐藏探针文件再删掉 */
  async probeWritable(dir) {
    if (!dir?.id) return false;
    const probe = {
      kind: "directory-file",
      directoryId: dir.id,
      relativePath: `.echo-download-probe-${Date.now()}.txt`,
    };
    try {
      const res = await this.ctx.fs.writeFile(probe, new TextEncoder().encode("ok"), { overwrite: true });
      if (!res?.ok) return false;
      try {
        await this.ctx.fs.deleteFile(probe);
      } catch {
        /* 清理失败不判死 */
      }
      return true;
    } catch {
      return false;
    }
  }
}
