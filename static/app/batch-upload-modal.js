// 批量上传模态框模块

import { FileValidator } from './file-validator.js';
import { ProviderDetector } from './provider-detector.js';
import { UploadQueueManager } from './upload-queue-manager.js';
import { showToast } from './utils.js';
import { t } from './i18n.js';

/**
 * 批量上传模态框类
 */
class BatchUploadModal {
    constructor() {
        this.modal = document.getElementById('batchUploadModal');
        this.dropZone = document.getElementById('dropZone');
        this.fileInput = document.getElementById('batchFileInput');
        this.fileList = document.getElementById('fileList');
        this.fileListContainer = document.getElementById('fileListContainer');
        this.selectFilesBtn = document.getElementById('selectFilesBtn');
        this.startUploadBtn = document.getElementById('startUploadBtn');
        this.cancelBtn = document.getElementById('batchCancelBtn');
        this.closeBtn = document.getElementById('batchUploadCloseBtn');
        this.clearAllBtn = document.getElementById('clearAllBtn');
        
        this.totalCountEl = document.getElementById('totalCount');
        this.successCountEl = document.getElementById('successCount');
        this.failCountEl = document.getElementById('failCount');
        
        this.queueManager = new UploadQueueManager();
        
        this.initEventListeners();
    }
    
    /**
     * 初始化事件监听器
     */
    initEventListeners() {
        // 关闭按钮
        this.closeBtn?.addEventListener('click', () => this.close());
        this.cancelBtn?.addEventListener('click', () => this.close());
        
        // 选择文件按钮
        this.selectFilesBtn?.addEventListener('click', () => {
            this.fileInput?.click();
        });
        
        // 文件输入变化
        this.fileInput?.addEventListener('change', (e) => {
            this.handleFileSelect(e.target.files);
        });
        
        // 拖拽事件
        this.dropZone?.addEventListener('click', () => {
            this.fileInput?.click();
        });
        
        this.dropZone?.addEventListener('dragover', (e) => {
            e.preventDefault();
            this.dropZone.classList.add('drag-over');
        });
        
        this.dropZone?.addEventListener('dragleave', () => {
            this.dropZone.classList.remove('drag-over');
        });
        
        this.dropZone?.addEventListener('drop', (e) => {
            e.preventDefault();
            this.dropZone.classList.remove('drag-over');
            this.handleFileSelect(e.dataTransfer.files);
        });
        
        // 开始上传按钮
        this.startUploadBtn?.addEventListener('click', () => {
            this.startUpload();
        });
        
        // 清空按钮
        this.clearAllBtn?.addEventListener('click', () => {
            this.clearAll();
        });
        
        // 点击模态框背景关闭
        this.modal?.addEventListener('click', (e) => {
            if (e.target === this.modal) {
                this.close();
            }
        });
    }
    
    /**
     * 打开模态框
     */
    open() {
        this.modal?.classList.add('show');
        this.reset();
    }
    
    /**
     * 关闭模态框
     */
    close() {
        if (this.queueManager.isUploading) {
            if (!confirm(t('batchUpload.confirmCancel') || '上传正在进行中，确定要取消吗？')) {
                return;
            }
            this.queueManager.cancelUpload();
        }
        
        this.modal?.classList.remove('show');
    }
    
    /**
     * 重置模态框状态
     */
    reset() {
        this.queueManager.clear();
        this.fileList.innerHTML = '';
        this.fileListContainer.style.display = 'none';
        this.updateSummary();
        this.updateUploadButton();
        
        if (this.fileInput) {
            this.fileInput.value = '';
        }
    }
    
    /**
     * 处理文件选择
     * @param {FileList} files - 选择的文件列表
     */
    async handleFileSelect(files) {
        if (!files || files.length === 0) {
            return;
        }
        
        const fileArray = Array.from(files);
        
        // 检查文件数量
        const currentCount = this.queueManager.getAllFiles().length;
        const totalCount = currentCount + fileArray.length;
        
        if (totalCount > FileValidator.MAX_FILE_COUNT) {
            showToast(
                t('common.warning'),
                t('batchUpload.tooManyFiles', { max: FileValidator.MAX_FILE_COUNT }) || 
                `最多只能上传 ${FileValidator.MAX_FILE_COUNT} 个文件`,
                'warning'
            );
            
            // 只添加允许的数量
            const allowedCount = FileValidator.MAX_FILE_COUNT - currentCount;
            fileArray.splice(allowedCount);
        }
        
        // 验证并添加文件
        for (const file of fileArray) {
            await this.addFile(file);
        }
        
        // 显示文件列表
        if (this.queueManager.getAllFiles().length > 0) {
            this.fileListContainer.style.display = 'block';
        }
        
        this.updateSummary();
        this.updateUploadButton();
    }
    
    /**
     * 添加文件到队列
     * @param {File} file - 文件对象
     */
    async addFile(file) {
        // 验证文件
        const validation = await FileValidator.validateFile(file);
        
        // 检测 Provider
        const detection = await ProviderDetector.detect(file);
        
        // 添加到队列
        const item = this.queueManager.addFile(
            file,
            detection.provider || 'gemini'  // 默认为 gemini
        );
        
        // 如果验证失败，标记为错误
        if (!validation.valid) {
            this.queueManager.updateFile(item.id, {
                status: 'error',
                error: validation.error
            });
        }
        
        // 渲染文件项
        this.renderFileItem(item, detection);
    }
    
    /**
     * 渲染文件项
     * @param {FileQueueItem} item - 队列项
     * @param {DetectionResult} detection - 检测结果
     */
    renderFileItem(item, detection) {
        const fileItem = document.createElement('div');
        fileItem.className = 'file-item';
        fileItem.id = `file-item-${item.id}`;
        
        const statusIcon = this.getStatusIcon(item.status);
        const providerBadge = this.getProviderBadge(item.provider, detection.confidence);
        
        fileItem.innerHTML = `
            <div class="file-item-icon ${item.status}">
                <i class="${statusIcon}"></i>
            </div>
            <div class="file-item-info">
                <div class="file-item-name" title="${item.file.name}">${item.file.name}</div>
                <div class="file-item-meta">
                    <span class="file-item-size">
                        <i class="fas fa-file"></i>
                        ${FileValidator.formatFileSize(item.file.size)}
                    </span>
                    <span class="file-item-provider">
                        <i class="fas fa-server"></i>
                        ${providerBadge}
                    </span>
                </div>
                ${item.error ? `<div class="file-item-error">${item.error}</div>` : ''}
                ${item.status === 'uploading' ? `
                    <div class="file-item-progress">
                        <div class="progress-bar">
                            <div class="progress-bar-fill" style="width: ${item.progress}%"></div>
                        </div>
                    </div>
                ` : ''}
            </div>
            <div class="file-item-status ${item.status}">
                ${this.getStatusText(item.status)}
            </div>
            <div class="file-item-actions">
                ${item.status === 'error' && !this.queueManager.isUploading ? `
                    <button class="btn btn-sm btn-primary retry-btn" data-file-id="${item.id}">
                        <i class="fas fa-redo"></i>
                    </button>
                ` : ''}
                ${item.status !== 'uploading' ? `
                    <button class="btn btn-sm btn-danger remove-btn" data-file-id="${item.id}">
                        <i class="fas fa-times"></i>
                    </button>
                ` : ''}
            </div>
        `;
        
        // 添加事件监听
        const retryBtn = fileItem.querySelector('.retry-btn');
        if (retryBtn) {
            retryBtn.addEventListener('click', () => this.retryFile(item.id));
        }
        
        const removeBtn = fileItem.querySelector('.remove-btn');
        if (removeBtn) {
            removeBtn.addEventListener('click', () => this.removeFile(item.id));
        }
        
        this.fileList.appendChild(fileItem);
    }
    
    /**
     * 更新文件项显示
     * @param {FileQueueItem} item - 队列项
     */
    updateFileItem(item) {
        const fileItem = document.getElementById(`file-item-${item.id}`);
        if (!fileItem) return;
        
        // 更新图标
        const icon = fileItem.querySelector('.file-item-icon');
        if (icon) {
            icon.className = `file-item-icon ${item.status}`;
            icon.querySelector('i').className = this.getStatusIcon(item.status);
        }
        
        // 更新状态文本
        const statusEl = fileItem.querySelector('.file-item-status');
        if (statusEl) {
            statusEl.className = `file-item-status ${item.status}`;
            statusEl.textContent = this.getStatusText(item.status);
        }
        
        // 更新进度条
        if (item.status === 'uploading') {
            let progressContainer = fileItem.querySelector('.file-item-progress');
            if (!progressContainer) {
                progressContainer = document.createElement('div');
                progressContainer.className = 'file-item-progress';
                progressContainer.innerHTML = `
                    <div class="progress-bar">
                        <div class="progress-bar-fill" style="width: 0%"></div>
                    </div>
                `;
                fileItem.querySelector('.file-item-info').appendChild(progressContainer);
            }
            
            const progressFill = progressContainer.querySelector('.progress-bar-fill');
            if (progressFill) {
                progressFill.style.width = `${item.progress}%`;
            }
        } else {
            const progressContainer = fileItem.querySelector('.file-item-progress');
            if (progressContainer) {
                progressContainer.remove();
            }
        }
        
        // 更新错误信息
        const existingError = fileItem.querySelector('.file-item-error');
        if (item.error) {
            if (!existingError) {
                const errorEl = document.createElement('div');
                errorEl.className = 'file-item-error';
                errorEl.textContent = item.error;
                fileItem.querySelector('.file-item-info').appendChild(errorEl);
            } else {
                existingError.textContent = item.error;
            }
        } else if (existingError) {
            existingError.remove();
        }
        
        // 更新操作按钮
        const actions = fileItem.querySelector('.file-item-actions');
        if (actions) {
            actions.innerHTML = '';
            
            if (item.status === 'error' && !this.queueManager.isUploading) {
                const retryBtn = document.createElement('button');
                retryBtn.className = 'btn btn-sm btn-primary retry-btn';
                retryBtn.innerHTML = '<i class="fas fa-redo"></i>';
                retryBtn.addEventListener('click', () => this.retryFile(item.id));
                actions.appendChild(retryBtn);
            }
            
            if (item.status !== 'uploading') {
                const removeBtn = document.createElement('button');
                removeBtn.className = 'btn btn-sm btn-danger remove-btn';
                removeBtn.innerHTML = '<i class="fas fa-times"></i>';
                removeBtn.addEventListener('click', () => this.removeFile(item.id));
                actions.appendChild(removeBtn);
            }
        }
    }
    
    /**
     * 获取状态图标
     * @param {string} status - 状态
     * @returns {string} - 图标类名
     */
    getStatusIcon(status) {
        const icons = {
            pending: 'fas fa-clock',
            validating: 'fas fa-spinner fa-spin',
            uploading: 'fas fa-spinner fa-spin',
            success: 'fas fa-check-circle',
            error: 'fas fa-exclamation-circle'
        };
        
        return icons[status] || 'fas fa-file';
    }
    
    /**
     * 获取状态文本
     * @param {string} status - 状态
     * @returns {string} - 状态文本
     */
    getStatusText(status) {
        const texts = {
            pending: t('batchUpload.status.pending') || '待上传',
            validating: t('batchUpload.status.validating') || '验证中',
            uploading: t('batchUpload.status.uploading') || '上传中',
            success: t('batchUpload.status.success') || '成功',
            error: t('batchUpload.status.error') || '失败'
        };
        
        return texts[status] || status;
    }
    
    /**
     * 获取 Provider 徽章
     * @param {string} provider - Provider 类型
     * @param {string} confidence - 置信度
     * @returns {string} - HTML 字符串
     */
    getProviderBadge(provider, confidence) {
        const displayName = ProviderDetector.getProviderDisplayName(provider);
        const confidenceIcon = confidence === 'high' ? '' : 
                              confidence === 'medium' ? '?' : '?';
        
        return `<span class="provider-badge ${provider}">${displayName}${confidenceIcon}</span>`;
    }
    
    /**
     * 移除文件
     * @param {string} fileId - 文件 ID
     */
    removeFile(fileId) {
        if (this.queueManager.removeFile(fileId)) {
            const fileItem = document.getElementById(`file-item-${fileId}`);
            if (fileItem) {
                fileItem.remove();
            }
            
            this.updateSummary();
            this.updateUploadButton();
            
            // 如果没有文件了，隐藏文件列表
            if (this.queueManager.getAllFiles().length === 0) {
                this.fileListContainer.style.display = 'none';
            }
        }
    }
    
    /**
     * 清空所有文件
     */
    clearAll() {
        if (this.queueManager.isUploading) {
            showToast(t('common.warning'), t('batchUpload.uploadingCannotClear') || '上传进行中，无法清空', 'warning');
            return;
        }
        
        if (this.queueManager.clear()) {
            this.fileList.innerHTML = '';
            this.fileListContainer.style.display = 'none';
            this.updateSummary();
            this.updateUploadButton();
        }
    }
    
    /**
     * 重试文件
     * @param {string} fileId - 文件 ID
     */
    async retryFile(fileId) {
        try {
            await this.queueManager.retryFile(fileId, (item) => {
                this.updateFileItem(item);
                this.updateSummary();
            });
            
            showToast(t('common.success'), t('batchUpload.retrySuccess') || '重试成功', 'success');
        } catch (error) {
            showToast(t('common.error'), error.message, 'error');
        }
    }
    
    /**
     * 开始上传
     */
    async startUpload() {
        if (!this.queueManager.hasPendingFiles()) {
            showToast(t('common.warning'), t('batchUpload.noPendingFiles') || '没有待上传的文件', 'warning');
            return;
        }
        
        this.startUploadBtn.disabled = true;
        this.startUploadBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> <span data-i18n="batchUpload.uploading">上传中...</span>';
        
        try {
            await this.queueManager.startUpload((item) => {
                this.updateFileItem(item);
                this.updateSummary();
            });
            
            // 上传完成
            const status = this.queueManager.getStatus();
            
            if (status.error === 0) {
                showToast(
                    t('common.success'),
                    t('batchUpload.allSuccess', { count: status.success }) || `所有文件上传成功 (${status.success})`,
                    'success'
                );
            } else if (status.success === 0) {
                showToast(
                    t('common.error'),
                    t('batchUpload.allFailed', { count: status.error }) || `所有文件上传失败 (${status.error})`,
                    'error'
                );
            } else {
                showToast(
                    t('common.warning'),
                    t('batchUpload.partialSuccess', { success: status.success, failed: status.error }) || 
                    `部分文件上传成功 (成功: ${status.success}, 失败: ${status.error})`,
                    'warning'
                );
            }
            
            // 广播配置更新事件，刷新配置列表
            if (status.success > 0 && window.loadConfigList) {
                setTimeout(() => {
                    window.loadConfigList();
                }, 500);
            }
        } catch (error) {
            showToast(t('common.error'), error.message, 'error');
        } finally {
            this.startUploadBtn.disabled = false;
            this.startUploadBtn.innerHTML = '<i class="fas fa-upload"></i> <span data-i18n="batchUpload.startUpload">开始上传</span>';
            this.updateUploadButton();
        }
    }
    
    /**
     * 更新摘要统计
     */
    updateSummary() {
        const status = this.queueManager.getStatus();
        
        if (this.totalCountEl) this.totalCountEl.textContent = status.total;
        if (this.successCountEl) this.successCountEl.textContent = status.success;
        if (this.failCountEl) this.failCountEl.textContent = status.error;
    }
    
    /**
     * 更新上传按钮状态
     */
    updateUploadButton() {
        if (this.startUploadBtn) {
            this.startUploadBtn.disabled = !this.queueManager.hasPendingFiles() || this.queueManager.isUploading;
        }
    }
}

// 导出单例
let batchUploadModalInstance = null;

function getBatchUploadModal() {
    if (!batchUploadModalInstance) {
        batchUploadModalInstance = new BatchUploadModal();
    }
    return batchUploadModalInstance;
}

export { BatchUploadModal, getBatchUploadModal };
