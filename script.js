document.addEventListener('DOMContentLoaded', () => {
    const expressionDisplay = document.getElementById('expression');
    const inputDisplay = document.getElementById('input');
    const previewDisplay = document.getElementById('preview');

    let currentInput = '0';
    let expression = []; // holds numbers and operators
    let isResultCalculated = false;

    // Initialize display
    updateDisplay();

    // Event listener for screen clicks (keypad)
    const keypad = document.querySelector('.keypad');
    keypad.addEventListener('click', (e) => {
        const target = e.target.closest('.key');
        if (!target) return;

        const key = target.getAttribute('data-key');
        const keyText = target.innerText;

        createRipple(e, target);
        handleInput(key, keyText);
    });

    // Keyboard support
    document.addEventListener('keydown', (e) => {
        let key = e.key;
        
        // Normalize keyboard inputs to match data-key attributes
        if (key === 'Divide') key = '/';
        if (key === 'Multiply') key = '*';
        if (key === 'Subtract') key = '-';
        if (key === 'Add') key = '+';
        if (key === 'Decimal') key = '.';
        if (key === 'Delete') key = 'Escape'; // Map Del key to Clear (AC)

        // Find matching key on UI
        const button = document.querySelector(`.key[data-key="${key}"]`) || 
                       (key === '*' && document.querySelector('.key[data-key="*"]')) ||
                       (key === '/' && document.querySelector('.key[data-key="/"]'));
        
        if (button) {
            e.preventDefault();
            button.classList.add('pressed');
            setTimeout(() => button.classList.remove('pressed'), 100);
            
            // Create a fake ripple for keyboard clicks in the center of the button
            createKeyboardRipple(button);
            
            handleInput(button.getAttribute('data-key'), button.innerText);
        }
    });

    function handleInput(key, text) {
        if (isNumber(key)) {
            inputNumber(key);
        } else if (isOperator(key)) {
            inputOperator(key);
        } else if (key === '.') {
            inputDecimal();
        } else if (key === 'Enter') {
            evaluate();
        } else if (key === 'Backspace') {
            backspace();
        } else if (key === 'Escape') {
            clearAll();
        } else if (key === 'negate') {
            negateValue();
        } else if (key === '%') {
            percentage();
        }
        
        updateDisplay();
    }

    function isNumber(val) {
        return /^[0-9]$/.test(val);
    }

    function isOperator(val) {
        return ['+', '-', '*', '/'].includes(val);
    }

    function inputNumber(num) {
        if (currentInput === '0' || isResultCalculated) {
            currentInput = num;
            isResultCalculated = false;
        } else if (currentInput === '-0') {
            currentInput = '-' + num;
        } else {
            // Cap input length to prevent display overflow
            if (currentInput.replace('.', '').replace('-', '').length < 15) {
                currentInput += num;
            }
        }
    }

    function inputDecimal() {
        if (isResultCalculated) {
            currentInput = '0.';
            isResultCalculated = false;
            return;
        }
        if (!currentInput.includes('.')) {
            currentInput += '.';
        }
    }

    function negateValue() {
        if (currentInput === '0' || currentInput === '') {
            currentInput = '-0';
        } else if (currentInput === '-0') {
            currentInput = '0';
        } else if (currentInput.startsWith('-')) {
            currentInput = currentInput.slice(1);
        } else {
            currentInput = '-' + currentInput;
        }
    }

    function percentage() {
        if (currentInput !== '' && currentInput !== '-0') {
            currentInput = (parseFloat(currentInput) / 100).toString();
        }
    }

    function inputOperator(op) {
        if (isResultCalculated) {
            expression = [currentInput];
            isResultCalculated = false;
        } else if (currentInput !== '' && currentInput !== '-0') {
            expression.push(currentInput);
        }

        // If expression is empty (e.g., operator pressed first), push '0' first
        if (expression.length === 0) {
            expression.push('0');
        }

        // Handle case where operator is clicked consecutively
        const lastToken = expression[expression.length - 1];
        if (isOperator(lastToken)) {
            expression[expression.length - 1] = op;
        } else {
            expression.push(op);
        }

        currentInput = '';
    }

    function backspace() {
        if (isResultCalculated) {
            clearAll();
            return;
        }
        
        if (currentInput.length > 1) {
            currentInput = currentInput.slice(0, -1);
            if (currentInput === '-') {
                currentInput = '0';
            }
        } else {
            currentInput = '0';
        }
    }

    function clearAll() {
        currentInput = '0';
        expression = [];
        isResultCalculated = false;
    }

    function evaluate() {
        if (expression.length === 0) return;

        if (currentInput !== '' && currentInput !== '-0') {
            expression.push(currentInput);
        }

        // Strip trailing operator if present
        if (isOperator(expression[expression.length - 1])) {
            expression.pop();
        }

        if (expression.length === 0) {
            currentInput = '0';
            return;
        }

        const rawResult = calculate(expression);
        const formattedResult = formatResult(rawResult);

        // Show completed expression in history
        const displayExpr = expression.map(t => {
            if (t === '*') return '×';
            if (t === '/') return '÷';
            if (t === '-') return '−';
            return t;
        }).join(' ') + ' =';

        expressionDisplay.innerText = displayExpr;
        currentInput = formattedResult;
        expression = [];
        isResultCalculated = true;
    }

    function calculate(tokens) {
        if (tokens.length === 0) return 0;

        let tempTokens = [...tokens];
        
        // Convert string values to floats
        let parsed = [];
        for (let i = 0; i < tempTokens.length; i++) {
            let t = tempTokens[i];
            if (isOperator(t)) {
                parsed.push(t);
            } else {
                parsed.push(parseFloat(t));
            }
        }

        // 1. Process multiplication and division
        let i = 0;
        while (i < parsed.length) {
            if (parsed[i] === '*' || parsed[i] === '/') {
                const prev = parsed[i - 1];
                const next = parsed[i + 1];
                
                if (next === undefined) {
                    parsed.splice(i - 1, 2, prev);
                    i--;
                    continue;
                }

                let res;
                if (parsed[i] === '*') {
                    res = prev * next;
                } else {
                    if (next === 0) {
                        return 'Error: Div by 0';
                    }
                    res = prev / next;
                }
                parsed.splice(i - 1, 3, res);
                i--;
            } else {
                i++;
            }
        }

        // 2. Process addition and subtraction
        i = 0;
        while (i < parsed.length) {
            if (parsed[i] === '+' || parsed[i] === '-') {
                const prev = parsed[i - 1];
                const next = parsed[i + 1];

                if (next === undefined) {
                    parsed.splice(i - 1, 2, prev);
                    i--;
                    continue;
                }

                const res = parsed[i] === '+' ? prev + next : prev - next;
                parsed.splice(i - 1, 3, res);
                i--;
            } else {
                i++;
            }
        }

        return parsed[0];
    }

    function formatResult(value) {
        if (typeof value === 'string') return value; // Errors
        if (isNaN(value)) return 'Error';
        
        // Scientific notation for extremes
        if (Math.abs(value) > 1e12 || (Math.abs(value) < 1e-6 && value !== 0)) {
            return value.toExponential(6);
        }

        // Clean up floats
        return Number(value.toFixed(10)).toString();
    }

    function updateDisplay() {
        // Update history display
        if (!isResultCalculated) {
            const displayExpr = expression.map(t => {
                if (t === '*') return '×';
                if (t === '/') return '÷';
                if (t === '-') return '−';
                return t;
            }).join(' ');
            expressionDisplay.innerText = displayExpr;
        }

        // Update main input display
        inputDisplay.innerText = currentInput === '' ? '0' : currentInput;

        // Auto scroll active input to the right
        inputDisplay.scrollLeft = inputDisplay.scrollWidth;
        expressionDisplay.scrollLeft = expressionDisplay.scrollWidth;

        // Real-time Preview logic
        showLivePreview();
    }

    function showLivePreview() {
        if (isResultCalculated || expression.length === 0) {
            previewDisplay.classList.remove('visible');
            return;
        }

        // Create virtual expression array for the preview
        let virtualExpr = [...expression];
        if (currentInput !== '' && currentInput !== '-0') {
            virtualExpr.push(currentInput);
        }

        // Strip trailing operator for live evaluation
        if (isOperator(virtualExpr[virtualExpr.length - 1])) {
            virtualExpr.pop();
        }

        if (virtualExpr.length <= 1) {
            previewDisplay.classList.remove('visible');
            return;
        }

        const previewVal = calculate(virtualExpr);
        
        if (typeof previewVal === 'string' && previewVal.startsWith('Error')) {
            previewDisplay.innerText = previewVal;
            previewDisplay.classList.add('visible');
        } else if (!isNaN(previewVal)) {
            previewDisplay.innerText = '= ' + formatResult(previewVal);
            previewDisplay.classList.add('visible');
        } else {
            previewDisplay.classList.remove('visible');
        }
    }

    // Ripple click animation helper
    function createRipple(event, button) {
        const circle = document.createElement('span');
        const diameter = Math.max(button.clientWidth, button.clientHeight);
        const radius = diameter / 2;

        const rect = button.getBoundingClientRect();
        
        circle.style.width = circle.style.height = `${diameter}px`;
        circle.style.left = `${event.clientX - rect.left - radius}px`;
        circle.style.top = `${event.clientY - rect.top - radius}px`;
        circle.classList.add('ripple');

        const prevRipple = button.querySelector('.ripple');
        if (prevRipple) {
            prevRipple.remove();
        }

        button.appendChild(circle);
    }

    // Keyboard trigger ripple helper
    function createKeyboardRipple(button) {
        const circle = document.createElement('span');
        const diameter = Math.max(button.clientWidth, button.clientHeight);
        const radius = diameter / 2;

        circle.style.width = circle.style.height = `${diameter}px`;
        circle.style.left = `${button.clientWidth / 2 - radius}px`;
        circle.style.top = `${button.clientHeight / 2 - radius}px`;
        circle.classList.add('ripple');

        const prevRipple = button.querySelector('.ripple');
        if (prevRipple) {
            prevRipple.remove();
        }

        button.appendChild(circle);
    }
});
