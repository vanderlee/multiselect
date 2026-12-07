/*!
 * Multiselect
 * Copyright (c) 2012-2026 Martijn W. van der Lee
 * Licensed under the MIT.
 */
(function (root) {
    'use strict';

    var instances = new WeakMap();

    function multiselect(element, options) {
        if (instances.has(element)) return instances.get(element);

        options = options || {};
        var document = element.ownerDocument;
        var view = document.defaultView;
        var form = element.form;
        var previousDisplay = element.style.display;
        var min = Number(element.getAttribute('min') ?? options.min ?? (element.multiple ? 0 : 1));
        var max = Math.max(min, Number(element.getAttribute('max') ?? options.max ??
            (element.multiple ? Infinity : 1)));
        var bounds = element.getBoundingClientRect();
        var container = document.createElement('div');
        var list = document.createElement('div');
        var anchor;
        var dragState;

        function dimension(value, measured, extra) {
            if (value === 'exact') return measured + 'px';
            if (value === 'fit' || value == null) return measured + extra + 'px';
            return value !== '' && !isNaN(value) ? value + 'px' : value;
        }

        container.className = 'multiselect-select';
        container.tabIndex = 0;
        container.style.width = dimension(options.width, bounds.width, 24);
        container.style.height = dimension(options.height, bounds.height, 0);
        container.addEventListener('selectstart', function (event) { event.preventDefault(); });
        list.className = 'multiselect-options';
        container.appendChild(list);

        var items = Array.from(element.options, function (option, index) {
            var row = document.createElement('div');
            var input = document.createElement('input');
            var label = document.createElement('span');
            var initial = option.selected;
            row.className = 'multiselect-option';
            input.type = max === 1 ? 'radio' : 'checkbox';
            if (typeof options.showOption === 'function') {
                var rendered = options.showOption(option.textContent, option.value, index);
                if (rendered && rendered.nodeType) label.appendChild(rendered);
                else label.innerHTML = rendered == null ? '' : rendered;
            } else {
                label.textContent = option.textContent;
            }
            row.append(input, label);
            list.appendChild(row);

            row.addEventListener('mousedown', function (event) {
                if (event.button !== 0 || disabled(option)) return;
                event.stopPropagation();
                dragState = !option.selected;
                var start = event.shiftKey ? (anchor ?? 0) : index;
                anchor = index;
                apply(items.slice(Math.min(start, index), Math.max(start, index) + 1), dragState);
            });
            row.addEventListener('mouseenter', function (event) {
                if ((event.buttons & 1) && dragState !== undefined) apply([items[index]], dragState);
            });
            // The row handles mouse activation; a keyboard click has detail zero.
            input.addEventListener('click', function (event) {
                if (event.detail === 0) {
                    apply([items[index]], !option.selected);
                }
                event.preventDefault();
                queueMicrotask(sync);
            });
            return {option: option, row: row, input: input, initial: initial};
        });

        function disabled(option) {
            return element.matches(':disabled') || option.matches(':disabled');
        }

        function sync() {
            items.forEach(function (item) {
                var selected = item.option.selected;
                var changed = selected !== item.initial;
                var inactive = disabled(item.option);
                item.input.checked = selected;
                item.input.disabled = inactive;
                item.row.classList.toggle('multiselect-selected', selected);
                item.row.classList.toggle('multiselect-disabled', inactive);
                item.row.classList.toggle('multiselect-changed', !!options.markChange && changed);
                item.row.classList.toggle('multiselect-unchanged', !!options.markChange && !changed);
            });
        }

        function apply(range, state) {
            var changed = false;
            range.forEach(function (item) {
                if (disabled(item.option) || item.option.selected === state) return;
                var selected = items.filter(function (candidate) { return candidate.option.selected; });
                if (state && max === 1) {
                    if (selected.some(function (candidate) { return disabled(candidate.option); })) return;
                    selected.forEach(function (candidate) { candidate.option.selected = false; });
                } else if (state ? selected.length >= max : selected.length <= min) {
                    return;
                }
                item.option.selected = state;
                changed = true;
            });
            if (changed) {
                sync();
                element.dispatchEvent(new view.Event('change', {bubbles: true}));
            }
        }

        function stopDrag() { dragState = undefined; }
        function reset() { queueMicrotask(sync); }

        var api = {
            refresh: sync,
            destroy: function () {
                view.removeEventListener('mouseup', stopDrag);
                element.removeEventListener('change', sync);
                if (form) form.removeEventListener('reset', reset);
                container.remove();
                element.style.display = previousDisplay;
                instances.delete(element);
            }
        };
        element.after(container);
        element.style.display = 'none';
        element.addEventListener('change', sync);
        view.addEventListener('mouseup', stopDrag);
        if (form) form.addEventListener('reset', reset);
        instances.set(element, api);
        sync();
        return api;
    }

    multiselect.install = function ($) {
        $.fn.multiselect = function (options) {
            return this.each(function () { multiselect(this, options); });
        };
    };

    if (typeof module === 'object' && module.exports) module.exports = multiselect;
    else root.multiselect = multiselect;
    if (root.jQuery) multiselect.install(root.jQuery);
})(typeof window === 'undefined' ? globalThis : window);
