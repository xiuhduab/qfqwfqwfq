/**
 * 批量上传凭证管理器
 */

import { showToast } from './utils.js';
import { t } from './i18n.js';

class BatchUploadManager {
    constructor() {
        this.files = [];
        this.isUploading = false;
        this.init();
    }

    init() {
        this.setupElements();
        this.setupEventListeners();
    }

    setupElements() {
        this.providerSelect = document.getElementById('batchProvider');
        this.fileInput = document.getElementById('batchFiles');
        this.uploadArea = document.getElementById('batchFileUploadArea');
        this.fileList = document.getElementById('batchFileList');
        this.uploadBtn = document.getElementById('batchUploadBtn');
        this.clearBtn = document.getElementById('batchClearBtn');
        this.progressContainer = document.getElementById('batchUploadProgress');
        this.progressFill = document.getElementById('batchProgressFill');
        this.progressText = document.getElementById('batchProgressText');
        this.resultContainer = document.getElementById('batchUploadResult');
        this.successCount = document.getElementById('batchSuccessCount');
        this.failedCount = document.getElementById('batchFailedCount');
        this.totalCount = document.getElementById('batchTotalCount');
        this.resultDetails = document.getElementById('batchResultDetails');
    }

    setupEventListeners() {
        // 点击上传区域
        this.uploadArea.addEventListener('click', (e) => {
            if (!this.isUploading && e.target.closest('.file-upload-placeholder')) {
                this.fileInput.click();
            }
        });

        // 文件选择
        this.fileInput.addEventListener('change', (e) => {
            this.handleFiles(Array.from(e.target.files));
        });

        // 拖拽上传
        this.uploadArea.addEventListener('dragover', (e) => {
            e.preventDefault();
            this.uploadArea.classList.add('drag-over');
        });

        this.uploadArea.addEventListener('dragleave', () => {
            this.uploadArea.classList.remove('drag-over');
        });

        this.uploadArea.addEventListener('drop', (e) => {
            e.preventDefault();
            this.uploadArea.classList.remove('drag-over');
            this.handleFiles(Array.from(e.dataTransfer.files));
        });

        // 上传按钮
        this.uploadBtn.addEventListener('click', () => {
            this.uploadFiles();
        });

        // 清空按钮
        this.clearBtn.addEventListener('click', () => {
            this.clearFiles();
        });
    }

    handleFiles(newFiles) {
        // 过滤有效文件
        const validFiles = newFiles.filter(file => {
            const ext = file.name.split('.').pop().toLowerCase();
            return ['json', 'txt', 'key', 'pem', 'p12', 'pfx', 'zip'].includes(ext);
        });

        if (validFiles.length === 0) {
            showToast(t('upload.batch.error.invalidFiles') || '没有有效的文件', 'error');
            return;
        }

        // 检查文件数量限制
        if (this.files.length + validFiles.length > 50) {
            showToast(t('upload.batch.error.tooManyFiles') || '文件数量超过限制（最多50个）', 'error');
            return;
        }

        // 添加文件
        this.files.push(...validFiles);
        this.updateFileList();
        this.updateButtons();
    }

    updateFileList() {
        if (this.files.length === 0) {
            this.fileList.style.display = 'none';
            document.querySelector('.file-upload-placeholder').style.display = 'block';
            return;
        }

        document.querySelector('.file-upload-placeholder').style.display = 'none';
        this.fileList.style.display = 'block';
        
        this.fileList.innerHTML = this.files.map((file, index) => `
            <div class="file-upload-item">
                <div class="file-upload-item-info">
                    <i class="fas ${this.getFileIcon(file.name)}"></i>
                    <div>
                        <div class="file-upload-item-name">${this.escapeHtml(file.name)}</div>
                        <div class="file-upload-item-size">${this.formatFileSize(file.size)}</div>
                    </div>
                </div>
                <button class="file-upload-item-remove" data-index="${index}" title="${t('common.delete') || '删除'}">
                    <i class="fas fa-times"></i>
                </button>
            </div>
        `).join('');

        // 绑定删除按钮事件
        this.fileList.querySelectorAll('.file-upload-item-remove').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const index = parseInt(e.currentTarget.dataset.index);
                this.removeFile(index);
            });
        });
    }

    removeFile(index) {
        this.files.splice(index, 1);
        this.updateFileList();
        this.updateButtons();
    }

    clearFiles() {
        this.files = [];
        this.fileInput.value = '';
        this.updateFileList();
        this.updateButtons();
        this.hideResult();
    }

    updateButtons() {
        const hasFiles = this.files.length > 0;
        this.uploadBtn.disabled = !hasFiles || this.isUploading;
        this.clearBtn.disabled = !hasFiles || this.isUploading;
    }

    async uploadFiles() {
        if (this.files.length === 0 || this.isUploading) return;

        this.isUploading = true;
        this.updateButtons();
        this.showProgress();
        this.hideResult();

        try {
            const formData = new FormData();
            const provider = this.providerSelect.value;
            
            formData.append('provider', provider);
            this.files.forEach(file => {
                formData.append('files', file);
            });

            this.updateProgress(0, t('upload.batch.uploading') || '正在上传...');

            const token = localStorage.getItem('authToken');
            const response = await fetch('/api/batch-upload-credentials', {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${token}`
                },
                body: formData
            });

            if (!response.ok) {
                throw new Error(`HTTP ${response.status}: ${response.statusText}`);
            }

            const result = await response.json();
            
            if (result.success) {
                this.showResult(result.results);
                showToast(result.message || t('upload.batch.success') || '批量上传完成', 'success');
                
                // 清空文件列表
                setTimeout(() => {
                    this.clearFiles();
                }, 2000);
            } else {
                throw new Error(result.error?.message || t('upload.batch.error.unknown') || '上传失败');
            }
        } catch (error) {
            console.error('批量上传失败:', error);
            showToast(t('upload.batch.error.failed') || `批量上传失败: ${error.message}`, 'error');
        } finally {
            this.isUploading = false;
            this.updateButtons();
            this.hideProgress();
        }
    }

    showProgress() {
        this.progressContainer.style.display = 'block';
    }

    hideProgress() {
        this.progressContainer.style.display = 'none';
    }

    updateProgress(percent, text) {
        this.progressFill.style.width = `${percent}%`;
        this.progressText.textContent = text;
    }

    showResult(results) {
        this.resultContainer.style.display = 'block';
        
        this.successCount.textContent = results.success.length;
        this.failedCount.textContent = results.failed.length;
        this.totalCount.textContent = results.total;

        // 显示详细结果
        const successItems = results.success.map(item => `
            <div class="result-item success">
                <div class="result-item-header">
                    <i class="fas fa-check-circle"></i>
                    <span class="result-item-filename">${this.escapeHtml(item.filename)}</span>
                </div>
                <div class="result-item-path">${this.escapeHtml(item.filePath)}</div>
            </div>
        `).join('');

        const failedItems = results.failed.map(item => `
            <div class="result-item failed">
                <div class="result-item-header">
                    <i class="fas fa-times-circle"></i>
                    <span class="result-item-filename">${this.escapeHtml(item.filename)}</span>
                </div>
                <div class="result-item-error">${this.escapeHtml(item.error)}</div>
            </div>
        `).join('');

        this.resultDetails.innerHTML = successItems + failedItems;
    }

    hideResult() {
        this.resultContainer.style.display = 'none';
    }

    getFileIcon(filename) {
        const ext = filename.split('.').pop().toLowerCase();
        const iconMap = {
            'json': 'fa-file-code',
            'txt': 'fa-file-alt',
            'key': 'fa-key',
            'pem': 'fa-certificate',
            'p12': 'fa-certificate',
            'pfx': 'fa-certificate',
            'zip': 'fa-file-archive'
        };
        return iconMap[ext] || 'fa-file';
    }

    formatFileSize(bytes) {
        if (bytes === 0) return '0 B';
        const k = 1024;
        const sizes = ['B', 'KB', 'MB', 'GB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return Math.round(bytes / Math.pow(k, i) * 100) / 100 + ' ' + sizes[i];
    }

    escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }
}

// 初始化批量上传管理器
let batchUploadManager;

export function initBatchUpload() {
    if (!batchUploadManager) {
        batchUploadManager = new BatchUploadManager();
    }
    return batchUploadManager;
}

// 页面加载时自动初始化
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initBatchUpload);
} else {
    initBatchUpload();
}
