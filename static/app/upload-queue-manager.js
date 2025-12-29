// 上传队列管理器模块

import { FileValidator } from './file-validator.js';

/**
 * 文件队列项接口
 * @typedef {Object} FileQueueItem
 * @property {string} id - 唯一标识符
 * @property {File} file - 文件对象
 * @property {string} provider - Provider 类型
 * @property {'pending'|'validating'|'uploading'|'success'|'error'} status - 状态
 * @property {number} progress - 上传进度 0-100
 * @property {string} [error] - 错误信息
 * @property {UploadResult} [result] - 上传结果
 */

/**
 * 上传结果接口
 * @typedef {Object} UploadResult
 * @property {string} filePath - 文件路径
 * @property {string} originalName - 原始文件名
 * @property {string} provider - Provider 类型
 */

/**
 * 队列状态接口
 * @typedef {Object} QueueStatus
 * @property {number} total - 总数
 * @property {number} pending - 待处理
 * @property {number} validating - 验证中
 * @property {number} uploading - 上传中
 * @property {number} success - 成功
 * @property {number} error - 失败
 */

/**
 * 上传队列管理器类
 */
class UploadQueueManager {
    constructor() {
        this.queue = new Map();
        this.isUploading = false;
        this.isCancelled = false;
        this.currentUploadId = null;
    }
    
    /**
     * 生成唯一 ID
     * @returns {string} - 唯一标识符
     */
    generateId() {
        return `file_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    }
    
    /**
     * 添加文件到队列
     * @param {File} file - 文件对象
     * @param {string} provider - Provider 类型
     * @returns {FileQueueItem} - 队列项
     */
    addFile(file, provider) {
        const id = this.generateId();
        const item = {
            id,
            file,
            provider,
            status: 'pending',
            progress: 0,
            error: null,
            result: null
        };
        
        this.queue.set(id, item);
        return item;
    }
    
    /**
     * 移除文件
     * @param {string} fileId - 文件 ID
     * @returns {boolean} - 是否成功移除
     */
    removeFile(fileId) {
        if (this.currentUploadId === fileId) {
            // 不能移除正在上传的文件
            return false;
        }
        
        return this.queue.delete(fileId);
    }
    
    /**
     * 获取文件
     * @param {string} fileId - 文件 ID
     * @returns {FileQueueItem|undefined} - 队列项
     */
    getFile(fileId) {
        return this.queue.get(fileId);
    }
    
    /**
     * 获取所有文件
     * @returns {FileQueueItem[]} - 所有队列项
     */
    getAllFiles() {
        return Array.from(this.queue.values());
    }
    
    /**
     * 清空队列
     */
    clear() {
        if (this.isUploading) {
            return false;
        }
        
        this.queue.clear();
        return true;
    }
    
    /**
     * 更新文件状态
     * @param {string} fileId - 文件 ID
     * @param {Object} updates - 更新内容
     */
    updateFile(fileId, updates) {
        const item = this.queue.get(fileId);
        if (item) {
            Object.assign(item, updates);
            this.queue.set(fileId, item);
        }
    }
    
    /**
     * 上传单个文件
     * @param {FileQueueItem} item - 队列项
     * @param {Function} onProgress - 进度回调
     * @returns {Promise<UploadResult>} - 上传结果
     */
    async uploadFile(item, onProgress) {
        this.currentUploadId = item.id;
        
        try {
            // 更新状态为上传中
            this.updateFile(item.id, {
                status: 'uploading',
                progress: 0
            });
            onProgress(item);
            
            // 创建 FormData
            const formData = new FormData();
            formData.append('file', item.file);
            formData.append('provider', item.provider);
            
            // 发送上传请求
            const response = await window.apiClient.upload('/upload-oauth-credentials', formData, (progressEvent) => {
                if (progressEvent.lengthComputable) {
                    const percentComplete = Math.round((progressEvent.loaded / progressEvent.total) * 100);
                    this.updateFile(item.id, { progress: percentComplete });
                    onProgress(item);
                }
            });
            
            // 上传成功
            const result = {
                filePath: response.filePath,
                originalName: response.originalName,
                provider: response.provider
            };
            
            this.updateFile(item.id, {
                status: 'success',
                progress: 100,
                result
            });
            onProgress(item);
            
            return result;
        } catch (error) {
            // 上传失败
            this.updateFile(item.id, {
                status: 'error',
                progress: 0,
                error: error.message || '上传失败'
            });
            onProgress(item);
            
            throw error;
        } finally {
            this.currentUploadId = null;
        }
    }
    
    /**
     * 开始批量上传
     * @param {Function} onProgress - 进度回调
     * @returns {Promise<void>}
     */
    async startUpload(onProgress) {
        if (this.isUploading) {
            throw new Error('上传已在进行中');
        }
        
        this.isUploading = true;
        this.isCancelled = false;
        
        const files = this.getAllFiles().filter(item => 
            item.status === 'pending' || item.status === 'error'
        );
        
        for (const item of files) {
            if (this.isCancelled) {
                break;
            }
            
            try {
                await this.uploadFile(item, onProgress);
            } catch (error) {
                console.error(`Failed to upload file ${item.file.name}:`, error);
                // 继续上传下一个文件
            }
        }
        
        this.isUploading = false;
    }
    
    /**
     * 取消上传
     */
    cancelUpload() {
        this.isCancelled = true;
        this.isUploading = false;
    }
    
    /**
     * 重试失败的文件
     * @param {string} fileId - 文件 ID
     * @param {Function} onProgress - 进度回调
     * @returns {Promise<UploadResult>} - 上传结果
     */
    async retryFile(fileId, onProgress) {
        const item = this.getFile(fileId);
        if (!item) {
            throw new Error('文件不存在');
        }
        
        if (item.status !== 'error') {
            throw new Error('只能重试失败的文件');
        }
        
        // 重置状态
        this.updateFile(fileId, {
            status: 'pending',
            progress: 0,
            error: null
        });
        
        return await this.uploadFile(item, onProgress);
    }
    
    /**
     * 获取队列状态
     * @returns {QueueStatus} - 队列状态
     */
    getStatus() {
        const files = this.getAllFiles();
        
        return {
            total: files.length,
            pending: files.filter(f => f.status === 'pending').length,
            validating: files.filter(f => f.status === 'validating').length,
            uploading: files.filter(f => f.status === 'uploading').length,
            success: files.filter(f => f.status === 'success').length,
            error: files.filter(f => f.status === 'error').length
        };
    }
    
    /**
     * 检查是否有待上传的文件
     * @returns {boolean}
     */
    hasPendingFiles() {
        return this.getAllFiles().some(f => 
            f.status === 'pending' || f.status === 'error'
        );
    }
    
    /**
     * 检查是否所有文件都已完成
     * @returns {boolean}
     */
    isAllCompleted() {
        const files = this.getAllFiles();
        if (files.length === 0) {
            return false;
        }
        
        return files.every(f => 
            f.status === 'success' || f.status === 'error'
        );
    }
}

export { UploadQueueManager };
