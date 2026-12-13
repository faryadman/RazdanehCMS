let serversTable = $('#serversTable').DataTable();
let lastPage = getLastPage();
let serversBaseUrl = "/admin/servers";
let formUrl;

function getLastPage() {
    return localStorage.getItem('lastPage');
}
function reloadTableAndGoToPage(pageNumber) {
    serversTable.page(pageNumber - 1).draw(false);
}

function saveLastPage() {
    // حذف رویداد
    serversTable.off('draw.dt');

    serversTable.on('draw.dt').on('draw.dt', function () {
        console.log('شماره صفحه فعلی: ', serversTable.page.info().page + 1);
        localStorage.setItem('lastPage', serversTable.page.info().page + 1);
    });
}

function getservers(isAd, filter) {
    filter = filter == undefined ? 1 : filter;
    let groupId = $('#selectedgroupId').val();
    let appId = $('#selectedappId').val();

    $.ajax({
        type: "GET",
        url: serversBaseUrl + '/List?groupId=' + groupId + '&appId=' + appId + '&isAd=' + isAd + '&filter=' + filter,
        contentType: "application/json; charset=utf-8",
        dataType: "json",
        success: function (result) {
            if (!Array.isArray(result)) {
                alert("پاسخ واکشی اطلاعات سرورها معتبر نیست. دوباره تلاش کنید.");
                return;
            }
            serversTable.clear().draw();
            renderservers(result);
            // تنظیم رویداد بعد از تغییر صفحه
            saveLastPage()

            // بازگشت به صفحه مورد نظر
            let currentPageNumber = lastPage !== null ? lastPage : 1;
            reloadTableAndGoToPage(currentPageNumber);
        },
        error: function (xmlhttprequest, textstatus, errorthrown) {
            alert("واکشی اطلاعات سرورها انجام نشد. دوباره تلاش کنید.");
        }
    });

}

function escapeServerText(value) {
    return String(value ?? '—').replace(/[&<>"']/g, character => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    })[character]);
}

function readServerConfig(config) {
    let root;
    try {
        root = typeof config === 'string' ? JSON.parse(config) : config;
    } catch {
        return { serverName: 'تنظیمات JSON نامعتبر است', hostName: '—' };
    }

    const text = value => typeof value === 'string' ? value.trim() : '';
    const items = Array.isArray(root?.outbounds) ? root.outbounds : [];
    const proxies = items.filter(item => item?.tag === 'proxy');
    const proxy = proxies.length === 1 ? proxies[0] : proxies.length === 0 ? items[0] : null;
    const stream = proxy?.streamSettings;
    const hostName = text(stream?.wsSettings?.headers?.Host) || '—';
    const tlsName = text(stream?.tlsSettings?.serverName);
    if (tlsName) return { serverName: tlsName, hostName };

    const tag = text(stream?.sockopt?.dialerProxy);
    const linked = tag ? items.filter(item => item !== proxy && item?.tag === tag) : [];
    const redirect = linked.length === 1 ? text(linked[0]?.settings?.redirect) : '';
    const address = text(proxy?.settings?.vnext?.[0]?.address);
    const serverName = redirect ? 'Redirect: ' + redirect : address ? 'Address: ' + address : '—';
    return { serverName, hostName };
}

function renderservers(data) {
    let isOdd = true;
    for (var i = 0; i < data.length; i++) {
        let item = data[i];

        let deleteChekbox = '<input class="deleteCheckbox" type="checkbox" data-item-id="' + item.id + '"/>';
        let editButton = '<button class="btn btn-sm btn-warning edit" ' +
            'data-item-id="' + item.id + '"' +
            '>edit</button>';

        let deleteButton = '<button class="btn btn-sm btn-danger    " onclick="deleteservers(' + item.id + ')">Delete</button>';
        let duplicateButton = '<button class="btn btn-sm btn-primary    " onclick="duplicate(' + item.id + ')">Duplicate</button>';
        let blackListButton = '<a class="btn btn-sm btn-dark" href="' + serversBaseUrl + '/blackList?id=' + item.id + '">BlackList</a>';
        let logsButton = '<a class="btn btn-sm btn-info" href="' + serversBaseUrl + '/logs?serverId=' + item.id + '">Logs</a>';
        let allLogsStatistics = renderStatistics(item.allLogsStatistics, 3);
        let irancellLogsStatistics = renderStatistics(item.irancellLogsStatistics, 0);
        let hamraheAvvalLogsStatistics = renderStatistics(item.hamraheAvvalLogsStatistics, 1);
        let unknownLogsStatistics = renderStatistics(item.unknownLogsStatistics, 2);
        let isAvailable = item.isAvailable ? "checked" : "";

        let isAdServer = item.isAd ? '<span class="badge badge-success">true</span>' : '<span class="badge badge-danger">false</span>';
        let buttonRefreshDomain = '<br><button class="btn btn-success btn-sm btn-block" onclick="domainRefresh(' + item.id + ')">Refresh Domain</button>';
        let buttonRefreshTcp = '<br><button class="btn btn-success btn-sm btn-block" onclick="tcpRefresh(' + item.id + ')">Refresh Tcp</button>';
        let buttonRefreshSubDomain = '<div><br><button class="btn btn-primary btn-sm btn-block" onclick="subdomainRefresh(' + item.id + ')">Refresh SubDomain</button></div>';
        let buttonDeleteDnsRecord = '<div><br><button class="btn btn-danger btn-sm btn-block" onclick="deleteAllDnsRecord(' + item.id + ')">Delete Dns Record</button></div>';
        let buttonDeleteTcpDnsRecord = '<div><br><button class="btn btn-danger btn-sm btn-block" onclick="deleteTcpDnsRecord(' + item.id + ')">Delete Tcp Dns Record</button></div>';
        let buttonCreateDnsRecord = '<div><br><button class="btn btn-warning btn-sm btn-block" onclick="createDnsRecord(' + item.id + ')">Create Dns Record</button></div>';

        let buttons = escapeServerText(item.currentDomainValue) +
            buttonRefreshDomain +
            buttonRefreshTcp +
            buttonRefreshSubDomain +
            buttonCreateDnsRecord +
            buttonDeleteDnsRecord +
            buttonDeleteTcpDnsRecord;

        const config = readServerConfig(item.config);


        let addedRow = serversTable.row.add([
            deleteChekbox,
            item.id,
            isAdServer,
            buttons,
            '<span class="badge badge-dark">' + escapeServerText(config.serverName) + '<hr/>Host:' + escapeServerText(config.hostName) + '<hr/>' + escapeServerText(item.updatedAtFormatted) + '</span>',
            escapeServerText(item.location),
            '<div>' + escapeServerText(item.ip) + '<br><button onclick="addToBlackList(' + item.id + ')" class="btn btn-primary btn-sm">add to blacklist</button></div>',
            '<span class="badge badge-dark">' + escapeServerText(item.group?.title) + '</span>',
            '<div class="custom-control custom-switch mr-2 mb-1"><input ' + isAvailable + ' type="checkbox" class="custom-control-input isAvailableInput" data-item-id="' + item.id + '" id="customSwitch' + item.id + '"><label class="custom-control-label" for="customSwitch' + item.id + '"></label></div>',
            item.isForHamraheAvval,
            item.isForIrancell,
            allLogsStatistics,
            irancellLogsStatistics,
            hamraheAvvalLogsStatistics,
            unknownLogsStatistics,
            blackListButton,
            logsButton,
            duplicateButton,
            editButton,
            deleteButton
        ]).node();

        if (isOdd)
            $(addedRow).css('background-color', 'rgb(233 233 233)');

        isOdd = !isOdd;

        $(addedRow).attr('data-row-id', item.id);
        $(addedRow).attr('id', item.id);
        $(addedRow).addClass('server');
    }
    serversTable.draw(false);
}

function newserver() {
    loading();
    initializeGroupSelectList();
    formUrl = serversBaseUrl + '/Create';
    $('#groupSelectListArea').css('display', 'block');
    $('#serversModal').modal();
    swal.close();
}
function goDomain() {
    loading();
    let url = '/admin/domains';
    window.location.href = url;
    swal.close();
}
function goIpList() {
    loading();
    let url = '/admin/ipconfig';
    window.location.href = url;
    swal.close();
}
function submitForm() {
    loading();
    let form = document.getElementById('serverForm');
    let formData = new FormData(form);
    $.ajax({
        url: formUrl,
        data: formData,
        method: 'POST',
        contentType: false,
        processData: false,
        success: function (data) {
            if (window.location.pathname.toLowerCase() == '/admin/servers'.toLowerCase()) {
                getservers(false);
            } else {
                getservers(true);
            }
            document.getElementById('serverForm').reset();
            $('#serversModal').modal('toggle');
            data.status == "0" ? Swal.fire('', data.message, 'error') : Swal.fire('', data.message, 'success');
        },
        error: function (xhr, ajaxOptions, thrownError) {
            let errors = xhr.responseJSON.errors;
            for (var i = 0; i < errors.length; i++) {
                toastr.error(errors[i]);
            }
            swal.close();
        }
    })
}

function subdomainRefresh(id) {
    loading();
    let form = document.getElementById('serverForm');
    let formData = new FormData(form);
    $.ajax({
        url: serversBaseUrl + `/changeSubDomain?id=‍${id}`,
        data: formData,
        method: 'POST',
        contentType: false,
        processData: false,
        success: function (data) {
            console.log('data', data);
            if (window.location.pathname.toLowerCase() == '/admin/servers'.toLowerCase()) {
                getservers(false);
            } else {
                getservers(true);
            }
            document.getElementById('serverForm').reset();
            data.status == "0" ? Swal.fire('', data.message, 'error') : Swal.fire('', data.message, 'success');
        },
        error: function (xhr, ajaxOptions, thrownError) {
            let errors = xhr.responseJSON.errors;
            for (var i = 0; i < errors.length; i++) {
                toastr.error(errors[i]);
            }
            swal.close();
        }
    })
}
function domainRefresh(id) {
    saveLastPage();
    loading();
    let form = document.getElementById('serverForm');
    let formData = new FormData(form);
    $.ajax({
        url: serversBaseUrl + `/changeDomain?id=‍${id}`,
        data: formData,
        method: 'POST',
        contentType: false,
        processData: false,
        success: function (data) {
            console.log('data', data);
            if (window.location.pathname.toLowerCase() == '/admin/servers'.toLowerCase()) {
                getservers(false);
            } else {
                getservers(true);
            }
            document.getElementById('serverForm').reset();
            data.status == "0" ? Swal.fire('', data.message, 'error') : Swal.fire('', data.message, 'success');
        },
        error: function (xhr, ajaxOptions, thrownError) {
            let errors = xhr.responseJSON.errors;
            for (var i = 0; i < errors.length; i++) {
                toastr.error(errors[i]);
            }
            swal.close();
        }
    })
}
function tcpRefresh(id) {
    saveLastPage();
    
    let form = document.getElementById('serverForm');
    let formData = new FormData(form);
    $.ajax({
        url: serversBaseUrl + `/refreshTcp?id=‍${id}`,
        data: formData,
        method: 'POST',
        contentType: false,
        processData: false,
        success: function (data) {
            console.log('data', data);
            if (window.location.pathname.toLowerCase() == '/admin/servers'.toLowerCase()) {
                getservers(false);
            } else {
                getservers(true);
            }
            document.getElementById('serverForm').reset();
            data.status == "0" ? Swal.fire('', data.message, 'error') : Swal.fire('', data.message, 'success');
        },
        error: function (xhr, ajaxOptions, thrownError) {
            const resp = xhr.responseJSON;
            const errors = (resp && resp.errors) || tryParseErrors(xhr.responseText) || ['An unexpected error occurred'];
            errors.forEach(e => toastr.error(e));
            Swal.close && Swal.close(); // prefer consistent Swal usage
        }
    })
}
function tryParseErrors(text) {
    try {
        const j = JSON.parse(text);
        return j && j.errors ? j.errors : null;
    } catch (e) { return null; }
}
function createDnsRecord(id) {
    loading();
    let form = document.getElementById('serverForm');
    let formData = new FormData(form);
    $.ajax({
        url: serversBaseUrl + `/CreateDnsRecord?id=‍${id}`,
        data: formData,
        method: 'POST',
        contentType: false,
        processData: false,
        success: function (data) {
            console.log('data', data);
            if (window.location.pathname.toLowerCase() == '/admin/servers'.toLowerCase()) {
                getservers(false);
            } else {
                getservers(true);
            }
            document.getElementById('serverForm').reset();
            data.status == "0" ? Swal.fire('', data.message, 'error') : Swal.fire('', data.message, 'success');
        },
        error: function (xhr, ajaxOptions, thrownError) {
            let errors = xhr.responseJSON.errors;
            for (var i = 0; i < errors.length; i++) {
                toastr.error(errors[i]);
            }
            swal.close();
        }
    })
}
function deleteAllDnsRecord(id) {
    loading();
    let form = document.getElementById('serverForm');
    let formData = new FormData(form);
    $.ajax({
        url: serversBaseUrl + `/DeleteDnsRecord?id=‍${id}`,
        data: formData,
        method: 'POST',
        contentType: false,
        processData: false,
        success: function (data) {
            console.log('data', data);
            if (window.location.pathname.toLowerCase() == '/admin/servers'.toLowerCase()) {
                getservers(false);
            } else {
                getservers(true);
            }
            document.getElementById('serverForm').reset();
            data.status == "0" ? Swal.fire('', data.message, 'error') : Swal.fire('', data.message, 'success');
        },
        error: function (xhr, ajaxOptions, thrownError) {
            let errors = xhr.responseJSON.errors;
            for (var i = 0; i < errors.length; i++) {
                toastr.error(errors[i]);
            }
            swal.close();
        }
    })
}
function deleteTcpDnsRecord(id) {
    loading();
    let form = document.getElementById('serverForm');
    let formData = new FormData(form);
    $.ajax({
        url: serversBaseUrl + `/DeleteTcpDnsRecord?id=‍${id}`,
        data: formData,
        method: 'POST',
        contentType: false,
        processData: false,
        success: function (data) {
            console.log('data', data);
            if (window.location.pathname.toLowerCase() == '/admin/servers'.toLowerCase()) {
                getservers(false);
            } else {
                getservers(true);
            }
            document.getElementById('serverForm').reset();
            data.status == "0" ? Swal.fire('', data.message, 'error') : Swal.fire('', data.message, 'success');
        },
        error: function (xhr, ajaxOptions, thrownError) {
            let errors = xhr.responseJSON.errors;
            for (var i = 0; i < errors.length; i++) {
                toastr.error(errors[i]);
            }
            swal.close();
        }
    })
}

function submitAdForm() {
    loading();
    let form = document.getElementById('serverForm');
    let formData = new FormData(form);
    $.ajax({
        url: formUrl + "Ad",
        data: formData,
        method: 'POST',
        contentType: false,
        processData: false,
        success: function (data) {
            getservers(true);
            document.getElementById('serverForm').reset();
            $('#serversModal').modal('toggle');
            data.status == "0" ? Swal.fire('', data.message, 'error') : Swal.fire('', data.message, 'success');
        },
        error: function (xhr, ajaxOptions, thrownError) {
            let errors = xhr.responseJSON.errors;
            for (var i = 0; i < errors.length; i++) {
                toastr.error(errors[i]);
            }
            swal.close();
        }
    })
}

function deleteservers(id) {
    Swal.fire({
        title: '',
        text: confirmDeleteQuestion,
        type: 'warning',
        showCancelButton: true,
        confirmButtonText: 'Yes',
        cancelButtonText: 'No',
        confirmButtonClass: 'btn btn-primary',
        cancelButtonClass: 'btn btn-danger ml-1',
        buttonsStyling: false,
    }).then(function (result) {
        if (result.value) {
            loading();
            let vm = {
                id: id
            };
            $.ajax({
                type: "POST",
                url: serversBaseUrl + '/Delete',
                data: vm,
                success: function (data) {
                    if (window.location.pathname.toLowerCase() == '/admin/servers'.toLowerCase()) {
                        getservers(false);
                    } else {
                        getservers(true);
                    }
                    data.status == "0" ? Swal.fire('', data.message, 'error') : Swal.fire('', data.message, 'success');
                }
            })
        }
    });
}

$('#serversTable').on('click', '.edit', function () {
    loading();
    let item = $(this);
    initializeGroupSelectList();
    $.ajax({
        url: serversBaseUrl + "/Detail?id=" + item.attr('data-item-id'),
        method: 'GET',
        success: function (data) {
            $('#itemId').val(item.attr('data-item-id'));
            setSelectListData('IsForHamraheAvval', data.isForHamraheAvval);
            setSelectListData('IsForIrancell', data.isForIrancell);
            $('#ConfigKey').val(data.configKey);
            $('#ConfigValue').val(data.configValue);
            $('#ServerName').val(data.serverName);
            $('#Config').val(data.config);
            $('#Location').val(data.location);
            $('#CurrentDomainValue').val(data.currentDomainValue);
            $('#Ip').val(data.ip);
            formUrl = serversBaseUrl + '/Edit';
            $('#groupSelectListArea').css('display', 'none');
            $('#serversModal').modal();
            Swal.close();
        },
        error: function (xhr, ajaxOptions, thrownError) {
            let errors = xhr.responseJSON.errors;
            for (var i = 0; i < errors.length; i++) {
                toastr.error(errors[i]);
            }
            swal.close();
        }
    });
})

function setSelectListData(id, value) {
    let element = document.getElementById(id);
    element.value = value;
}

function initializeGroupSelectList() {
    loading();
    let isAd;
    if (window.location.pathname.toLowerCase() == '/admin/servers/adIndex'.toLowerCase()) {
        console.log(true);
        isAd = true;
        $.ajax({
            url: '/admin/groups/list?isAd=' + isAd,
            method: 'GET',
            success: function (data) {
                $('#GroupId').empty();
                for (var i = 0; i < data.length; i++) {
                    let item = data[i];
                    $('#GroupId').append('<option value="' + item.id + '">' + item.title + '</option>');
                }
            }
        });
    } else {
        isAd = false;
        $.ajax({
            url: '/admin/groups/list?isAd=' + isAd,
            method: 'GET',
            success: function (data) {
                $('#GroupId').empty();
                for (var i = 0; i < data.length; i++) {
                    let item = data[i];
                    $('#GroupId').append('<option value="' + item.id + '">' + item.title + '</option>');
                }
            }
        });
    }
}

function renderStatistics(item, type) {
    let className = "";
    switch (type) {
        case 0:
            className = "irancellLogs logshow p-1";
            break

        case 1:
            className = "HamraheAvvalLogs logshow p-1";
            break

        case 2:
            className = "unknownLogs logshow p-1";
            break
        default:
            className = "AllLogs logshow p-1";
    }

    let statistics = item != null ? '<div class="' + className + '">' +
        '<span>Count : ' + item.count + '</span><br/>' +
        '<span class="text-success">SCount : ' + item.successCount + '</span><br/>' +
        '<span class="text-danger">FCount : ' + item.failCount + '</span><br/>' +
        '<span class="text-success">SPercentage : ' + calculatePercentage(item.successCount, item.count) + '%</span><br/>' +
        '<span class="text-danger">FPercentage : ' + calculatePercentage(item.failCount, item.count) + '%</span><br/>' +
        '</div>' : '<div class="' + className + '"></div>';

    return statistics;
}

function calculatePercentage(count, totalCount) {
    return Math.round((count / totalCount) * 100);
}

function addToBlackList(id) {
    Swal.fire({
        title: '',
        text: confirmDeleteQuestion,
        type: 'warning',
        showCancelButton: true,
        confirmButtonText: 'Yes',
        cancelButtonText: 'No',
        confirmButtonClass: 'btn btn-primary',
        cancelButtonClass: 'btn btn-danger ml-1',
        buttonsStyling: false,
    }).then(function (result) {
        if (result.value) {
            loading();
            let vm = {
                id: id
            };
            $.ajax({
                type: "POST",
                url: serversBaseUrl + '/addToBlackList',
                data: vm,
                success: function (data) {
                    //getservers();
                    data.status == "0" ? Swal.fire('', data.message, 'error') : Swal.fire('', data.message, 'success');
                },
                error: function (xhr, ajaxOptions, thrownError) {
                    let errors = xhr.responseJSON.errors;
                    for (var i = 0; i < errors.length; i++) {
                        toastr.error(errors[i]);
                    }
                    swal.close();
                }
            })
        }
    });
}

let counter = 0;
let refreshId = setInterval(function () {
    if (counter == 100000) {
        clearInterval(refreshId);
    }
    $('.HamraheAvvalLogs').css('background', 'rgb(180, 243, 245)');
    $('.irancellLogs').css('background', 'rgb(250, 255, 190)');
    $('.AllLogs').css('background', 'rgb(228 200 255)');
    $('.unknownLogs').css('background', '#ffd6d9');
    $('.logshow').css('border-radius', '10px');
    counter++;
}, 100);


$('#serversTable').on('change', '.isAvailableInput', function () {
    loading();
    let input = $(this);
    let model = {
        id: input.attr('data-item-id')
    }
    $.ajax({
        type: "POST",
        url: serversBaseUrl + '/toggleIsAvailableInput',
        data: model,
        dataType: "json",
        success: function (data) {
            data.status == "0" ? Swal.fire('', data.message, 'error') : Swal.fire('', data.message, 'success');
        },
        error: function (xmlhttprequest, textstatus, errorthrown) {
            alert(" بروز اشکال در اتصال به اینترنت ");
            swal.close();
        }
    });
});

function filterservers() {
    loading();
    $('#filterserversModal').modal();
    swal.close();
}

function filter() {
    loading();
    let result = $('#filterInput').val();
    if (window.location.pathname.toLowerCase() == '/admin/servers'.toLowerCase()) {
        getservers(false, result);
    } else {
        getservers(true, result);
    }
    setTimeout(function () {
        swal.close();
        $('#filterserversModal').modal('toggle');
    }, 4000);
}

function duplicate(id) {
    Swal.fire({
        title: '',
        text: confirmDeleteQuestion,
        type: 'warning',
        showCancelButton: true,
        confirmButtonText: 'Yes',
        cancelButtonText: 'No',
        confirmButtonClass: 'btn btn-primary',
        cancelButtonClass: 'btn btn-danger ml-1',
        buttonsStyling: false,
    }).then(function (result) {
        if (result.value) {
            loading();
            let vm = {
                id: id
            };
            $.ajax({
                type: "POST",
                url: serversBaseUrl + '/Duplicate',
                data: vm,
                success: function (data) {
                    if (window.location.pathname.toLowerCase() == '/admin/servers'.toLowerCase()) {
                        getservers(false);
                    } else {
                        getservers(true);
                    }
                    data.status == "0" ? Swal.fire('', data.message, 'error') : Swal.fire('', data.message, 'success');
                }
            })
        }
    });
}
function onClickChangeServerAddresses() {
    loading();
    $('#changeServerAddressModal').modal();
    swal.close();
}
function onClickDeleteDns() {
    loading();
    $('#onClickDeleteDns').modal();
    swal.close();
}

function onClickChangeServerAddressSubmit() {
    $('#changeServerAddressModal').modal('toggle');
    loading();
    let result = $('#addressInput').val();
    let model = {
        address: result
    }
    $.ajax({
        type: "POST",
        url: serversBaseUrl + '/ChangeServerAddressInput',
        data: model,
        dataType: "json",
        success: function (data) {
            if (window.location.pathname.toLowerCase() == '/admin/servers'.toLowerCase()) {
                getservers(false);
            } else {
                getservers(true);
            }
            data.status == "0" ? swal.fire('', data.message, 'error') : swal.fire('', data.message, 'success');
        },
        error: function (xmlhttprequest, textstatus, errorthrown) {
            swal.close();
            alert(" بروز اشکال در اتصال به اینترنت ");

        }
    });
}

$('#selectAllCheckbox').change(function () {
    var isChecked = $(this).prop('checked');
    $('.deleteCheckbox').prop('checked', isChecked).each(function () {
        var itemId = $(this).attr('data-item-id');
        $(this).val(itemId);
    });
});


