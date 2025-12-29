// 文件验证器模块

/**
 * 文件验证结果接口
 * @typedef {Object} ValidationResult
 * @property {boolean} valid - 是否有效
 * @property {string} [error] - 错误信息
 * @property {string[]} [warnings] - 警告信息
 */

/**
 * 文件验证器类
 */
class FileValidator {
    /**
     * 允许的文件扩展名
     */
    static ALLOWED_EXTENSIONS = ['.json', '.txt', '.key', '.pem', '.p12', '.pfx'];
    
    /**
     * 最大文件大小 (5MB)
     */
    static MAX_FILE_SIZE = 5 * 1024 * 1024;
    
    /**
     * 最大文件数量
     */
    static MAX_FILE_COUNT = 20;
    
    /**
     * 验证文件类型
     * @param {File} file - 要验证的文件
     * @returns {boolean} - 是否为有效文件类型
     */
    static validateFileType(file) {
        if (!file || !file.name) {
            return false;
        }
        
        const fileName = file.name.toLowerCase();
        return this.ALLOWED_EXTENSIONS.some(ext => fileName.endsWith(ext));
    }
    
    /**
     * 验证文件大小
     * @param {File} file - 要验证的文件
     * @param {number} [maxSize] - 最大文件大小（字节），默认为 5MB
     * @returns {boolean} - 是否符合大小限制
     */
    static validateFileSize(file, maxSize = this.MAX_FILE_SIZE) {
        if (!file) {
            return false;
        }
        
        return file.size > 0 && file.size <= maxSize;
    }
    
    /**
     * 验证 JSON 格式
     * @param {File} file - 要验证的文件
     * @returns {Promise<ValidationResult>} - 验证结果
     */
    static async validateJSON(file) {
        if (!file.name.toLowerCase().endsWith('.json')) {
            return { valid: true }; // 非 JSON 文件跳过验证
        }
        
        try {
            const text = await file.text();
            
            if (!text.trim()) {
                return {
                    valid: false,
                    error: 'JSON 文件为空'
                };
            }
            
            JSON.parse(text);
            return { valid: true };
        } catch (error) {
            return {
                valid: false,
                error: `JSON 格式无效: ${error.message}`
            };
        }
    }
    
    /**
     * 验证单个文件
     * @param {File} file - 要验证的文件
     * @returns {Promise<ValidationResult>} - 验证结果
     */
    static async validateFile(file) {
        // 验证文件类型
        if (!this.validateFileType(file)) {
            return {
                valid: false,
                error: `不支持的文件类型。仅支持: ${this.ALLOWED_EXTENSIONS.join(', ')}`
            };
        }
        
        // 验证文件大小
        if (!this.validateFileSize(file)) {
            if (file.size === 0) {
                return {
                    valid: false,
                    error: '文件为空'
                };
            }
            
            const maxSizeMB = (this.MAX_FILE_SIZE / (1024 * 1024)).toFixed(1);
            return {
                valid: false,
                error: `文件大小超过限制 (最大 ${maxSizeMB}MB)`
            };
        }
        
        // 验证 JSON 格式
        const jsonResult = await this.validateJSON(file);
        if (!jsonResult.valid) {
            return jsonResult;
        }
        
        return { valid: true };
    }
    
    /**
     * 批量验证文件
     * @param {File[]} files - 要验证的文件数组
     * @returns {Promise<ValidationResult[]>} - 验证结果数组
     */
    static async validateFiles(files) {
        if (!Array.isArray(files)) {
            return [];
        }
        
        // 检查文件数量
        if (files.length > this.MAX_FILE_COUNT) {
            const results = [];
            for (let i = 0; i < files.length; i++) {
                if (i < this.MAX_FILE_COUNT) {
                    results.push(await this.validateFile(files[i]));
                } else {
                    results.push({
                        valid: false,
                        error: `超过最大文件数量限制 (最多 ${this.MAX_FILE_COUNT} 个文件)`
                    });
                }
            }
            return results;
        }
        
        // 验证每个文件
        const results = await Promise.all(
            files.map(file => this.validateFile(file))
        );
        
        return results;
    }
    
    /**
     * 格式化文件大小
     * @param {number} bytes - 字节数
     * @returns {string} - 格式化后的文件大小
     */
    static formatFileSize(bytes) {
        if (bytes === 0) return '0 B';
        
        const k = 1024;
        const sizes = ['B', 'KB', 'MB', 'GB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        
        return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
    }
}

export { FileValidator };
